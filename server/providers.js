import { setTimeout as delay } from 'node:timers/promises';
import { z } from 'zod';
import { randomUUID } from 'node:crypto';
import { persona, signals } from './scenario.js';

export const replyAdapterVersion = 'lightning-schema-v1';

export class ProviderError extends Error { constructor(message, status = 502) { super(message); this.status = status; } }
export function configuration(env = process.env) {
  const requested = env.LLM_PROVIDER?.trim().toLowerCase() || (env.NEBIUS_API_KEY || env.TOKEN_FACTORY_API_KEY ? 'nebius' : 'assemblyai');
  const provider = ['tokenfactory', 'token_factory'].includes(requested) ? 'nebius' : requested;
  if (!['assemblyai', 'nvidia', 'nebius'].includes(provider)) throw new Error('LLM_PROVIDER must be nebius, nvidia or assemblyai. Unknown providers are never routed to AssemblyAI.');
  let nebiusBase = env.NEBIUS_BASE_URL?.trim() || 'https://api.tokenfactory.nebius.com/v1';
  if (provider === 'nebius') {
    const url = new URL(nebiusBase);
    if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash || !(url.hostname.endsWith('.nebius.com') || url.hostname === 'api.studio.nebius.ai')) throw new Error('NEBIUS_BASE_URL must be an HTTPS Nebius API base URL without credentials or query parameters.');
    nebiusBase = nebiusBase.replace(/\/+$/, '');
    if (!nebiusBase.endsWith('/v1')) throw new Error('NEBIUS_BASE_URL must end in /v1 (not /chat/completions).');
  }
  return {
    assemblyKey: env.ASSEMBLYAI_API_KEY || '',
    llmKey: provider === 'nebius' ? env.NEBIUS_API_KEY || env.TOKEN_FACTORY_API_KEY || '' : provider === 'nvidia' ? env.NVIDIA_API_KEY || '' : env.ASSEMBLYAI_API_KEY || '',
    llmUrl: provider === 'nebius' ? `${nebiusBase}/chat/completions` : provider === 'nvidia' ? 'https://integrate.api.nvidia.com/v1/chat/completions' : 'https://llmgw.us.assemblyai.com/v1/chat/completions',
    llmProvider: provider,
    model: (provider === 'nebius' ? env.NEBIUS_MODEL?.trim() : '') || env.LLM_MODEL?.trim() || (provider === 'nebius' ? '' : provider === 'nvidia' ? 'nvidia/nvidia-nemotron-nano-9b-v2' : 'nemotron-nano-9b-v2'),
    speechModel: env.ASSEMBLYAI_STT_MODEL || 'universal-2',
    voice: env.ASSEMBLYAI_VOICE_ID?.trim() || 'aai-charlotte',
    streamingModel: env.ASSEMBLYAI_STREAMING_MODEL || 'assemblyai-stt-3-7-realtime-agent',
  };
}
export const modelAuthorization = config => config.llmProvider === 'assemblyai' ? config.llmKey : `Bearer ${config.llmKey}`;

function providerFailure(url, status, category = '', details = {}) {
  const operation = url.includes('llmgw.') || url.includes('integrate.api.nvidia.com') || url.includes('tokenfactory.') || url.includes('api.studio.nebius.ai') ? 'Margaret’s reply' : url.includes('tts.') ? 'Margaret’s voice' : 'Speech transcription';
  const reference = randomUUID();
  const hint = category === 'invalid_messages' ? 'The reply service rejected the conversation format. Please ask the prototype owner to check its configuration.'
    : category === 'invalid_parameter' ? 'The reply service rejected a configuration setting. Please ask the prototype owner to check it.'
    : category === 'access_not_enabled' ? (url.includes('llmgw.') ? 'This account does not have access to the selected conversational model. Ask the prototype owner to check model access; your unsent draft is preserved.' : 'The model is not enabled for this account or region. Check the provider dashboard.')
    : category === 'context_limit' ? 'The model context limit was reached. Finish this session and start a new one.'
    : category === 'invalid_model' || status === 404 ? 'Check the configured model or voice ID and its availability in your provider account.'
    : status === 401 || status === 403 ? 'The provider rejected its credentials or account access. Check the server configuration.'
    : status === 402 ? 'The provider requires credits or billing access. Check the provider dashboard.'
    : status === 429 ? 'The provider is busy or its credit limit was reached. Please try again shortly.'
    : status === 400 || status === 422 ? 'The service rejected the request configuration. Please ask the prototype owner to check the settings using this reference.'
    : status === 0 ? 'The service did not respond. Check the server connection and try again.'
    : 'The provider could not complete this request. Please try again.';
  const error = new ProviderError(`${operation} failed${status ? ` (provider HTTP ${status})` : ''}. ${hint} Reference: ${reference}.`, status === 0 ? 504 : 502);
  // Deliberately exclude provider bodies, request headers, audio and dialogue.
  console.error('[provider_failure]', JSON.stringify({ reference, operation, providerHost: new URL(url).hostname, upstreamStatus: status || null, category: category || 'request_failed', ...details }));
  return error;
}
// Only fixed categories, known parameter names and UUID request IDs leave this
// function. Provider error bodies may echo a key or dialogue and stay private.
export function classifyProviderError(detail) {
  const description = typeof detail === 'string' ? detail : JSON.stringify(detail ?? {});
  const category = /context.{0,50}(?:limit|length)|maximum context/i.test(description) ? 'context_limit'
    : /(?:access|subscription|entitlement).{0,80}(?:model|enabled|required)|free.?tier|paid account.{0,30}required|model.{0,80}(?:access denied|not enabled)/i.test(description) ? 'access_not_enabled'
    : /model.{0,80}(?:not supported|not found|unknown|invalid|unavailable|not recognized)|(?:unsupported|invalid|unknown).{0,30}model/i.test(description) ? 'invalid_model'
    : /(?:messages?|roles?|conversation).{0,120}(?:alternat|first|last|unsupported|invalid|required|must|start|end)|(?:unsupported|invalid).{0,40}(?:role|message)/i.test(description) ? 'invalid_messages'
    : /max_tokens|max_completion_tokens|temperature|top_p|unsupported.{0,30}parameter/i.test(description) ? 'invalid_parameter' : '';
  const parameters = ['model', 'messages', 'max_tokens', 'max_completion_tokens', 'temperature', 'top_p', 'response_format'].filter(name => new RegExp(`\\b${name}\\b`, 'i').test(description));
  const providerRequestId = typeof detail?.request_id === 'string' && /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(detail.request_id) ? detail.request_id : undefined;
  return { category, metadata: { ...(providerRequestId ? { providerRequestId } : {}), ...(parameters.length ? { parameters } : {}) } };
}

async function checkedFetch(url, options, timeout = 25000) {
  let response;
  try { response = await fetch(url, { ...options, signal: AbortSignal.timeout(timeout) }); }
  catch { throw providerFailure(url, 0); }
  if (!response.ok) {
    const text = await response.text().catch(() => '');
    let detail;
    try { detail = JSON.parse(text); } catch { detail = text; }
    const diagnosis = classifyProviderError(detail);
    throw providerFailure(url, response.status, diagnosis.category, diagnosis.metadata);

  }
  return response;
}

const replySchema = z.object({ mode: z.enum(['resident', 'trainer']), affect: z.enum(['guarded', 'settling', 'heard']), reply: z.string().min(1).max(900) }).strict();
const replyJSONSchema = {
  type: 'object',
  properties: { mode: { type: 'string', enum: ['resident', 'trainer'] }, affect: { type: 'string', enum: ['guarded', 'settling', 'heard'] }, reply: { type: 'string' } },
  required: ['mode', 'affect', 'reply'], additionalProperties: false,
};
export function replyRequest(config, session, text) {
  if (!config.model) throw new ProviderError('Set NEBIUS_MODEL to the exact model ID from your Token Factory API example, then restart the backend.', 503);
  const nebiusNemotron = config.llmProvider === 'nebius' && /nemotron/i.test(config.model);
  return {
    model: config.model,
    messages: [{ role: 'system', content: `${persona}${!nebiusNemotron && /nemotron/i.test(config.model) ? '\n/no_think' : ''}${signals(text).force ? '\nThe latest turn may contain pressure. Respond to its actual subject, remain guarded, and preserve your choice; do not agree merely because the student insists.' : ''}` }, { role: 'user', content: 'Begin the fictional practice conversation as Margaret. The assistant turns below are what you have already said.' }, ...session.messages.map(m => ({ role: m.role === 'student' ? 'user' : 'assistant', content: m.text })), { role: 'user', content: text }],
    max_tokens: nebiusNemotron ? 1024 : 600, temperature: 0.55,
    ...(nebiusNemotron ? {
      chat_template_kwargs: { enable_thinking: false },
      response_format: { type: 'json_schema', json_schema: { name: 'margaret_reply', schema: replyJSONSchema } },
    } : {}),
  };
}

// This inspector never returns reasoning text, including on a failure. Only a
// complete final JSON envelope can reach the public session or speech adapter.
export function inspectReply(result) {
  const choice = result?.choices?.[0], message = choice?.message;
  const finishReason = ['stop', 'length', 'tool_calls', 'content_filter'].includes(choice?.finish_reason) ? choice.finish_reason : 'unknown';
  const hasReasoning = Boolean(message?.reasoning_content || message?.reasoning) || (typeof message?.content === 'string' && /<\/?(?:think|reasoning)>/i.test(message.content));
  let content = message?.content;
  if (Array.isArray(content)) content = content.every(p => p?.type === 'text' && typeof p.text === 'string') ? content.map(p => p.text).join('') : null;
  const summary = { finishReason, hasContent: typeof content === 'string' && Boolean(content.trim()), hasReasoning };
  const fail = issue => ({ ...summary, issue });
  if (finishReason === 'length') return fail('token_limit');
  if (finishReason === 'tool_calls' || finishReason === 'content_filter') return fail('no_final_reply');
  if (typeof content !== 'string' || !content.trim()) return fail(hasReasoning ? 'reasoning_only' : 'empty_content');
  content = content.trim();
  // Some serving stacks include a completed (often empty) leading think block
  // even with thinking disabled. Discard it entirely; never recover partial JSON.
  while (/^<(?:think|reasoning)>/i.test(content)) {
    const opening = content.match(/^<(think|reasoning)>/i)[1];
    const closing = new RegExp(`</${opening}>`, 'i').exec(content);
    if (!closing) return fail('unclosed_reasoning');
    content = content.slice(closing.index + closing[0].length).trimStart();
  }
  if (/<\/?(?:think|reasoning)>/i.test(content)) return fail('mixed_reasoning');
  content = content.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  let value;
  try { value = JSON.parse(content); } catch { return fail('invalid_json'); }
  const parsed = replySchema.safeParse(value);
  if (!parsed.success) return fail('invalid_schema');
  return { ...summary, reply: parsed.data };
}

export async function residentReply(config, session, text) {
  const body = replyRequest(config, session, text);
  const response = await checkedFetch(config.llmUrl, { method: 'POST', headers: { 'Content-Type': 'application/json', authorization: modelAuthorization(config) }, body: JSON.stringify(body) });
  const result = await response.json();
  const inspected = inspectReply(result);
  if (!inspected.reply) {
    const reference = randomUUID();
    console.error('[provider_output_failure]', JSON.stringify({ reference, provider: config.llmProvider, issue: inspected.issue, finishReason: inspected.finishReason, hasContent: inspected.hasContent, hasReasoning: inspected.hasReasoning }));
    const reason = inspected.issue === 'token_limit' ? 'The model reached its response limit before completing a reply.' : 'The model returned an unusable reply.';
    throw new ProviderError(`${reason} Your turn was not saved; please retry. Reference: ${reference}.`);
  }
  return { ...inspected.reply, usage: { inputTokens: result.usage?.input_tokens ?? result.usage?.prompt_tokens ?? 0, outputTokens: result.usage?.output_tokens ?? result.usage?.completion_tokens ?? 0 } };
}

export async function transcribe(config, bytes, onCreated = () => {}) {
  const headers = { authorization: config.assemblyKey, 'Content-Type': 'application/octet-stream' };
  const upload = await checkedFetch('https://api.assemblyai.com/v2/upload', { method: 'POST', headers, body: bytes });
  const { upload_url } = await upload.json();
  if (typeof upload_url !== 'string') throw new ProviderError('Audio upload failed. Please try again.');
  const submitted = await checkedFetch('https://api.assemblyai.com/v2/transcript', { method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify({ audio_url: upload_url, speech_models: [config.speechModel], language_code: 'en' }) });
  const { id } = await submitted.json();
  if (!id || !/^[a-zA-Z0-9-]+$/.test(id)) throw new ProviderError('Transcription could not be started.');
  onCreated(id);
  try {
    const deadline = Date.now() + 75000;
    while (Date.now() < deadline) {
      const polled = await checkedFetch(`https://api.assemblyai.com/v2/transcript/${id}`, { headers: { authorization: config.assemblyKey } }, 10000);
      const result = await polled.json();
      if (result.status === 'error') throw new ProviderError('The recording could not be transcribed. Please record again or type your message.');
      if (result.status === 'completed') {
        if (!result.text?.trim()) throw new ProviderError('No speech was detected. Try again closer to the microphone.', 422);
        if (result.text.length > 6000) throw new ProviderError('The recording exceeds 6,000 characters. Please use a shorter turn.', 422);
        return { text: result.text, seconds: result.audio_duration || 0 };
      }
      await delay(800);
    }
    throw new ProviderError('Transcription took too long. Please retry or type your message.', 504);
  } finally {
    // Delete provider transcript after reading it, including failed/timeout jobs.
    try { await checkedFetch(`https://api.assemblyai.com/v2/transcript/${id}`, { method: 'DELETE', headers: { authorization: config.assemblyKey } }, 10000); }
    catch { console.warn('Provider transcript cleanup failed; review provider retention settings.'); }
  }
}

export async function synthesize(config, text) {
  const response = await checkedFetch('https://tts.us.assemblyai.com/v1/speech', { method: 'POST', headers: { authorization: config.assemblyKey, 'Content-Type': 'application/json' }, body: JSON.stringify({ text, voice_id: config.voice, language: 'english', container: 'wav', stream: false }) }, 30000);
  if (!response.headers.get('content-type')?.includes('audio/')) throw new ProviderError('The speech service returned an invalid recording.');
  const bytes = Buffer.from(await response.arrayBuffer());
  if (!bytes.length || bytes.length > 12 * 1024 * 1024) throw new ProviderError('The speech service returned an invalid recording.');
  const voiceId = response.headers.get('x-tts-voice-id');
  if (voiceId && voiceId.toLowerCase() !== config.voice.toLowerCase()) throw new ProviderError('The speech service returned a different voice than requested. Please check the voice configuration.');
  return { bytes, characters: Number(response.headers.get('x-tts-billed-characters')) || text.length, voiceId, voiceVerified: Boolean(voiceId) };
}

export async function streamingToken(config) {
  const response = await checkedFetch('https://token.assemblyai.com/v1/token', { method: 'POST', headers: { Authorization: config.assemblyKey, 'Content-Type': 'application/json' }, body: JSON.stringify({ product: 'streaming', expires_in_seconds: 10, max_session_duration_seconds: 60 }) });
  const result = await response.json();
  if (typeof result.token !== 'string' || !result.token) throw new ProviderError('Live captions could not be started. Use recording transcription instead.');
  return { token: result.token, model: config.streamingModel };
}

import { setTimeout as delay } from 'node:timers/promises';
import { z } from 'zod';
import { randomUUID } from 'node:crypto';
import { persona, signals } from './scenario.js';

export class ProviderError extends Error { constructor(message, status = 502) { super(message); this.status = status; } }
export function configuration(env = process.env) {
  const direct = env.LLM_PROVIDER === 'nvidia';
  return {
    assemblyKey: env.ASSEMBLYAI_API_KEY || '',
    llmKey: direct ? env.NVIDIA_API_KEY || '' : env.ASSEMBLYAI_API_KEY || '',
    llmUrl: direct ? 'https://integrate.api.nvidia.com/v1/chat/completions' : 'https://llmgw.us.assemblyai.com/v1/chat/completions',
    llmProvider: direct ? 'nvidia' : 'assemblyai',
    model: env.LLM_MODEL || (direct ? 'nvidia/nvidia-nemotron-nano-9b-v2' : 'nemotron-nano-9b-v2'),
    speechModel: env.ASSEMBLYAI_STT_MODEL || 'universal-2',
    voice: env.ASSEMBLYAI_VOICE_ID || 'aai-mary',
  };
}

function providerFailure(url, status, category = '') {
  const operation = url.includes('llmgw.') || url.includes('integrate.api.nvidia.com') ? 'Margaret’s reply' : url.includes('tts.') ? 'Margaret’s voice' : 'Speech transcription';
  const reference = randomUUID();
  const hint = category === 'context_limit' ? 'The model context limit was reached. Finish this session and start a new one.'
    : category === 'invalid_model' || status === 404 ? 'Check the configured model or voice ID and its availability in your provider account.'
    : status === 401 || status === 403 ? 'The provider rejected its credentials or account access. Check the server configuration.'
    : status === 402 ? 'The provider requires credits or billing access. Check the provider dashboard.'
    : status === 429 ? 'The provider is busy or its credit limit was reached. Please try again shortly.'
    : status === 400 || status === 422 ? 'The provider rejected the request format or configuration. Check the model/voice settings and the reference in the backend log.'
    : status === 0 ? 'The service did not respond. Check the server connection and try again.'
    : 'The provider could not complete this request. Please try again.';
  const error = new ProviderError(`${operation} failed${status ? ` (provider HTTP ${status})` : ''}. ${hint} Reference: ${reference}.`, status === 0 ? 504 : 502);
  // Deliberately exclude provider bodies, request headers, audio and dialogue.
  console.error('[provider_failure]', JSON.stringify({ reference, operation, providerHost: new URL(url).hostname, upstreamStatus: status || null, category: category || 'request_failed' }));
  return error;
}
async function checkedFetch(url, options, timeout = 25000) {
  let response;
  try { response = await fetch(url, { ...options, signal: AbortSignal.timeout(timeout) }); }
  catch { throw providerFailure(url, 0); }
  if (!response.ok) {
    const detail = await response.json().catch(() => null);
    // Inspect only to select a fixed error category; never display/log raw text.
    const description = [detail?.message, detail?.error?.message, typeof detail?.error === 'string' ? detail.error : '', ...(Array.isArray(detail?.metadata?.errors) ? detail.metadata.errors : [])].filter(x => typeof x === 'string').join(' ');
    const category = /context.{0,40}(?:limit|length)|maximum context/i.test(description) ? 'context_limit' : /model.{0,80}(?:not supported|not found|unknown|invalid|unavailable)/i.test(description) ? 'invalid_model' : '';
    throw providerFailure(url, response.status, category);
  }
  return response;
}

const replySchema = z.object({ mode: z.enum(['resident', 'trainer']), affect: z.enum(['guarded', 'settling', 'heard']), reply: z.string().min(1).max(900) });
export async function residentReply(config, session, text) {
  const body = {
    model: config.model,
    messages: [{ role: 'system', content: `${persona}${config.model.includes('nemotron') ? '\n/no_think' : ''}${signals(text).force ? '\nThe latest turn may contain pressure. Respond to its actual subject, remain guarded, and preserve your choice; do not agree merely because the student insists.' : ''}` }, { role: 'user', content: 'Begin the fictional practice conversation as Margaret. The assistant turns below are what you have already said.' }, ...session.messages.map(m => ({ role: m.role === 'student' ? 'user' : 'assistant', content: m.text })), { role: 'user', content: text }],
    max_tokens: 600, temperature: 0.55,
  };
  const response = await checkedFetch(config.llmUrl, { method: 'POST', headers: { 'Content-Type': 'application/json', authorization: config.llmProvider === 'nvidia' ? `Bearer ${config.llmKey}` : config.llmKey }, body: JSON.stringify(body) });
  const result = await response.json();
  const content = result.choices?.[0]?.message?.content;
  if (typeof content !== 'string' || /<\/?(?:think|reasoning)>/i.test(content)) throw new ProviderError('The model returned an unusable reply. Your turn was not saved; please retry.');
  let parsed;
  try { parsed = replySchema.parse(JSON.parse(content.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, ''))); }
  catch { throw new ProviderError('The model returned an unusable reply. Your turn was not saved; please retry.'); }
  return { ...parsed, usage: { inputTokens: result.usage?.prompt_tokens || 0, outputTokens: result.usage?.completion_tokens || 0 } };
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
  return { bytes, characters: Number(response.headers.get('x-tts-billed-characters')) || text.length };
}

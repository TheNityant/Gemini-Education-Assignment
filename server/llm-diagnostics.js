import { replyRequest } from './providers.js';
import { opening } from './scenario.js';

// This command uses fixed fictional inputs, never a stored session. Its error
// output is still redacted because an upstream error might echo credentials.
export function redactDiagnostic(value, secrets, depth = 0) {
  if (depth > 4) return '[omitted]';
  if (typeof value === 'string') {
    let safe = value;
    for (const secret of secrets.filter(Boolean)) safe = safe.split(secret).join('[redacted]');
    return safe.replace(/(?:Bearer\s+)[^\s"']+/gi, 'Bearer [redacted]').replace(/[\u0000-\u001f\u007f]/g, ' ').slice(0, 2400);
  }
  if (Array.isArray(value)) return value.slice(0, 12).map(item => redactDiagnostic(item, secrets, depth + 1));
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).slice(0, 20).map(([key, item]) => [key, /authorization|api.?key|token|messages|prompt|reasoning|request_body/i.test(key) ? '[redacted]' : redactDiagnostic(item, secrets, depth + 1)]));
  return value;
}

export async function diagnoseLLM(config, fetcher = globalThis.fetch) {
  if (!config.llmKey) throw new Error('No model API key is configured. Keep your real key in .env; never paste it into chat.');
  const secrets = [config.llmKey, config.assemblyKey];
  const full = replyRequest(config, { messages: [{ role: 'resident', text: opening }] }, 'Hello Margaret. We can leave the shower for later. Would you like a cup of tea?');
  const reports = [];
  async function probe(name, body) {
    try {
      const response = await fetcher(config.llmUrl, { method: 'POST', headers: { 'Content-Type': 'application/json', authorization: config.llmProvider === 'nvidia' ? `Bearer ${config.llmKey}` : config.llmKey }, body: JSON.stringify(body), signal: AbortSignal.timeout(30000) });
      const text = await response.text();
      let data;
      try { data = JSON.parse(text); } catch { data = { message: text }; }
      if (!response.ok) return { test: name, status: response.status, error: redactDiagnostic({ message: data?.message, error: data?.error, detail: data?.detail, validationErrors: data?.metadata?.errors, providerRequestId: data?.request_id }, secrets) };
      let validReply = false;
      if (name === 'application_request') {
        try {
          const reply = JSON.parse(data.choices?.[0]?.message?.content?.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, ''));
          validReply = ['resident', 'trainer'].includes(reply.mode) && ['guarded', 'settling', 'heard'].includes(reply.affect) && typeof reply.reply === 'string' && reply.reply.length > 0 && reply.reply.length <= 900;
        } catch { /* Report a format failure without printing generated content. */ }
      }
      return { test: name, status: response.status, ...(name === 'application_request' ? { validReplyFormat: validReply } : {}), ...(typeof data?.request_id === 'string' ? { providerRequestId: redactDiagnostic(data.request_id, secrets) } : {}) };
    } catch { return { test: name, status: null, error: 'Connection failed or the 30-second timeout expired.' }; }
  }
  const first = await probe('application_request', full);
  reports.push(first);
  // If the application-shaped payload is rejected, test model/account access
  // independently with one user message and the minimum required parameters.
  if ([400, 422].includes(first.status)) reports.push(await probe('minimal_model_request', { model: config.model, messages: [{ role: 'user', content: 'Reply with the single word hello.' }], max_tokens: 64 }));
  return { provider: config.llmProvider, model: redactDiagnostic(config.model, secrets), endpoint: config.llmUrl, reports };
}

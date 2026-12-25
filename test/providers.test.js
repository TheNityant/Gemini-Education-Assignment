import test from 'node:test';
import assert from 'node:assert/strict';
import { configuration, residentReply, transcribe, synthesize } from '../server/providers.js';

function stub(t, fn) { const original = globalThis.fetch; globalThis.fetch = fn; t.after(() => { globalThis.fetch = original; }); }
const json = body => new Response(JSON.stringify(body), { headers: { 'Content-Type': 'application/json' } });

test('Gateway request carries the persona and complete ordered dialogue', async t => {
  let captured;
  stub(t, async (url, init) => { captured = { url, ...init, body: JSON.parse(init.body) }; return json({ choices: [{ message: { content: JSON.stringify({ mode: 'resident', reply: 'Could we wait?', affect: 'guarded' }) } }], usage: { prompt_tokens: 47, completion_tokens: 12 } }); });
  const result = await residentReply(configuration({ ASSEMBLYAI_API_KEY: 'fixture-key' }), { messages: [{ role: 'resident', text: 'Hello.' }, { role: 'student', text: 'My name is Alex.' }, { role: 'resident', text: 'Hello Alex.' }] }, 'Would you prefer to wait?');
  assert.equal(captured.body.messages[0].role, 'system'); assert.equal(captured.body.messages.length, 6); assert.equal(captured.body.messages[3].content, 'My name is Alex.'); assert.equal(captured.headers.authorization, 'fixture-key'); assert.equal(result.usage.inputTokens, 47);
});
test('invalid or reasoning-contaminated model output fails closed', async t => {
  let current;
  stub(t, async () => json({ choices: [{ message: { content: current } }] }));
  for (const content of ['not json', '<think>private reasoning</think>{"reply":"hello"}', '{"mode":"resident","reply":"hello","affect":"invented"}']) {
    current = content;
    await assert.rejects(residentReply(configuration({ ASSEMBLYAI_API_KEY: 'fake' }), { messages: [] }, 'Hello'), /unusable reply/);
  }
});
test('transcription uploads raw bytes, polls, and deletes its provider transcript', async t => {
  const calls = [];
  stub(t, async (url, init = {}) => {
    calls.push({ url, ...init });
    if (url.endsWith('/upload')) { assert.ok(Buffer.isBuffer(init.body)); return json({ upload_url: 'https://provider.example/fixture' }); }
    if (init.method === 'POST') { assert.deepEqual(JSON.parse(init.body).speech_models, ['universal-2']); return json({ id: 'fixture-id' }); }
    if (init.method === 'DELETE') return json({ id: 'fixture-id' });
    return json({ status: 'completed', text: 'Hello Margaret.', audio_duration: 2 });
  });
  const result = await transcribe(configuration({ ASSEMBLYAI_API_KEY: 'fake' }), Buffer.alloc(400));
  assert.equal(result.text, 'Hello Margaret.'); assert.equal(calls.at(-1).method, 'DELETE');
});
test('failed/silent transcription still requests provider deletion', async t => {
  let deleted = false;
  stub(t, async (url, init = {}) => {
    if (url.endsWith('/upload')) return json({ upload_url: 'https://provider.example/fixture' });
    if (init.method === 'POST') return json({ id: 'fixture-id' });
    if (init.method === 'DELETE') { deleted = true; return json({}); }
    return json({ status: 'completed', text: '' });
  });
  await assert.rejects(transcribe(configuration({ ASSEMBLYAI_API_KEY: 'fake' }), Buffer.alloc(400)), /No speech/); assert.equal(deleted, true);
});
test('TTS uses the documented WAV endpoint and rejects non-audio errors', async t => {
  stub(t, async (url, init) => { assert.equal(url, 'https://tts.us.assemblyai.com/v1/speech'); const body = JSON.parse(init.body); assert.equal(body.container, 'wav'); assert.equal(body.stream, false); assert.equal(body.text, 'Hello.'); return new Response('RIFF-fixture', { headers: { 'content-type': 'audio/wav', 'x-tts-billed-characters': '6' } }); });
  const result = await synthesize(configuration({ ASSEMBLYAI_API_KEY: 'fake' }), 'Hello.'); assert.equal(result.characters, 6); assert.ok(Buffer.isBuffer(result.bytes));
  globalThis.fetch = async () => json({ error: 'bad' });
  await assert.rejects(synthesize(configuration({ ASSEMBLYAI_API_KEY: 'fake' }), 'Hello.'), /invalid recording/);
});
test('NVIDIA uses its own key and Bearer scheme; credentials errors are redacted', async t => {
  stub(t, async (_url, init) => { assert.equal(init.headers.authorization, 'Bearer fake-nvidia'); return new Response('private provider internals', { status: 401 }); });
  await assert.rejects(residentReply(configuration({ LLM_PROVIDER: 'nvidia', NVIDIA_API_KEY: 'fake-nvidia' }), { messages: [] }, 'Hello'), /rejected its credentials/);
});

test('provider failures identify operation and HTTP status without leaking bodies or credentials', async t => {
  const logs = [], original = console.error;
  console.error = (...parts) => logs.push(parts.join(' '));
  t.after(() => { console.error = original; });
  stub(t, async () => new Response(JSON.stringify({ message: 'model confidential-model is not supported; private dialogue and secret-key' }), { status: 400, headers: { 'Content-Type': 'application/json' } }));
  await assert.rejects(residentReply(configuration({ ASSEMBLYAI_API_KEY: 'secret-key' }), { messages: [] }, 'private dialogue'), e => {
    assert.match(e.message, /Margaret’s reply failed.*HTTP 400/);
    assert.match(e.message, /model or voice ID/);
    assert.match(e.message, /Reference:/);
    assert.doesNotMatch(e.message, /private dialogue|secret-key|confidential-model/);
    return true;
  });
  assert.match(logs.join(' '), /upstreamStatus.*400/);
  assert.doesNotMatch(logs.join(' '), /private dialogue|secret-key|confidential-model/);
  globalThis.fetch = async () => new Response('private failure body', { status: 503 });
  await assert.rejects(synthesize(configuration({ ASSEMBLYAI_API_KEY: 'secret-key' }), 'fictional text'), /Margaret’s voice failed.*HTTP 503/);
});

test('Gateway-native usage fields are counted as well as OpenAI-compatible fields', async t => {
  stub(t, async () => json({ choices: [{ message: { content: '{"mode":"resident","affect":"heard","reply":"A cup of tea would be lovely."}' } }], usage: { input_tokens: 83, output_tokens: 19 } }));
  const result = await residentReply(configuration({ ASSEMBLYAI_API_KEY: 'fake' }), { messages: [] }, 'Would you like tea?');
  assert.equal(result.usage.inputTokens, 83);
  assert.equal(result.usage.outputTokens, 19);
});

test('plain text, nested validation errors and provider request IDs get safe useful categories', async () => {
  const { classifyProviderError } = await import('../server/providers.js');
  assert.equal(classifyProviderError('Unsupported role: system').category, 'invalid_messages');
  const invalid = classifyProviderError({ detail: [{ loc: ['body', 'max_tokens'], msg: 'Input must be greater than zero' }], request_id: '01234567-89ab-cdef-0123-456789abcdef' });
  assert.equal(invalid.category, 'invalid_parameter');
  assert.deepEqual(invalid.metadata.parameters, ['max_tokens']);
  assert.equal(invalid.metadata.providerRequestId, '01234567-89ab-cdef-0123-456789abcdef');
});

test('Token Factory uses Nebius endpoint/key/Bearer and the exact model, never AssemblyAI routing', async t => {
  const config = configuration({ LLM_PROVIDER: 'tokenfactory', NEBIUS_API_KEY: 'fixture-nebius-key', ASSEMBLYAI_API_KEY: 'fixture-stt-key', NEBIUS_MODEL: 'nvidia/fixture-Nemotron-model' });
  assert.equal(config.llmProvider, 'nebius');
  assert.equal(config.assemblyKey, 'fixture-stt-key');
  stub(t, async (url, init) => {
    assert.equal(url, 'https://api.tokenfactory.nebius.com/v1/chat/completions');
    assert.equal(init.headers.authorization, 'Bearer fixture-nebius-key');
    const request = JSON.parse(init.body);
    assert.equal(request.model, 'nvidia/fixture-Nemotron-model');
    assert.equal(request.chat_template_kwargs.enable_thinking, false);
    assert.equal(request.response_format.type, 'json_schema');
    assert.equal(request.max_tokens, 1024);
    return json({ choices: [{ message: { content: '{"mode":"resident","affect":"heard","reply":"A cup of tea would be nice."}' } }] });
  });
  const result = await residentReply(config, { messages: [] }, 'Would you like tea?');
  assert.equal(result.affect, 'heard');
  assert.equal(configuration({ NEBIUS_API_KEY: 'fake' }).llmProvider, 'nebius');
  assert.equal(configuration({ LLM_PROVIDER: 'nebius', NEBIUS_BASE_URL: 'https://api.tokenfactory.us-central1.nebius.com/v1/', NEBIUS_MODEL: 'exact-id' }).llmUrl, 'https://api.tokenfactory.us-central1.nebius.com/v1/chat/completions');
  assert.throws(() => configuration({ LLM_PROVIDER: 'typo' }), /Unknown providers/);
  assert.throws(() => configuration({ LLM_PROVIDER: 'nebius', NEBIUS_BASE_URL: 'https://unrelated.invalid/v1' }), /HTTPS Nebius/);
});

test('Lightning final-answer handling discards completed reasoning prefixes and rejects incomplete or contaminated output', async t => {
  const { inspectReply, replyRequest } = await import('../server/providers.js');
  const valid = '{"mode":"resident","affect":"heard","reply":"Some tea would be lovely."}';
  const result = content => ({ choices: [{ finish_reason: 'stop', message: { content, reasoning_content: 'discarded-internal-fixture' } }] });
  assert.equal(inspectReply(result(valid)).reply.reply, 'Some tea would be lovely.');
  const prefixed = inspectReply(result(`<think>discarded-internal-fixture</think>\n\`\`\`json\n${valid}\n\`\`\``));
  assert.equal(prefixed.reply.reply, 'Some tea would be lovely.');
  assert.doesNotMatch(JSON.stringify(prefixed), /discarded-internal-fixture/);
  assert.equal(inspectReply(result('<think>unfinished-fixture')).issue, 'unclosed_reasoning');
  assert.equal(inspectReply(result(`Explanation before ${valid}`)).issue, 'invalid_json');
  assert.equal(inspectReply(result('{"mode":"resident","affect":"heard","reply":"<think>blocked</think>"}')).issue, 'mixed_reasoning');
  assert.equal(inspectReply({ choices: [{ finish_reason: 'length', message: { content: valid } }] }).issue, 'token_limit');
  assert.equal(inspectReply(result(null)).issue, 'reasoning_only');
  assert.equal(inspectReply(result('{"mode":"resident","affect":"heard","reply":"hello","analysis":"blocked"}')).issue, 'invalid_schema');
  assert.equal(inspectReply(result([{ type: 'text', text: valid }])).reply.mode, 'resident');
  const config = configuration({ LLM_PROVIDER: 'nebius', NEBIUS_MODEL: 'nvidia/Nemotron-3_5-Lightning', NEBIUS_API_KEY: 'fake' });
  const request = replyRequest(config, { messages: [] }, 'Hello');
  assert.deepEqual(request.chat_template_kwargs, { enable_thinking: false });
  assert.deepEqual(request.response_format.json_schema.schema.required, ['mode', 'affect', 'reply']);
  const logs = [], originalLog = console.error;
  console.error = (...args) => logs.push(args.join(' ')); t.after(() => { console.error = originalLog; });
  stub(t, async () => json({ choices: [{ finish_reason: 'length', message: { content: '', reasoning_content: 'discarded-internal-fixture' } }] }));
  await assert.rejects(residentReply(config, { messages: [] }, 'Hello'), /response limit/);
  assert.match(logs.join(' '), /token_limit/);
  assert.doesNotMatch(logs.join(' '), /discarded-internal-fixture/);
});

test('live captions mint short-lived streaming-only tokens without returning the permanent key', async t => {
  const { streamingToken } = await import('../server/providers.js');
  const original = globalThis.fetch; let sent;
  globalThis.fetch = async (url, options) => { sent = { url, options }; return new Response(JSON.stringify({ token: 'temporary-fixture' }), { headers: { 'Content-Type': 'application/json' } }); };
  t.after(() => { globalThis.fetch = original; });
  const result = await streamingToken({ assemblyKey: 'private-key', streamingModel: 'assemblyai-stt-3-7-realtime-agent' });
  assert.equal(sent.url, 'https://token.assemblyai.com/v1/token');
  assert.deepEqual(JSON.parse(sent.options.body), { product: 'streaming', expires_in_seconds: 10, max_session_duration_seconds: 60 });
  assert.equal(JSON.stringify(result).includes('private-key'), false);
});

test('Margaret defaults to the documented older female voice and verifies the returned identity', async t => {
  assert.equal(configuration({}).voice, 'aai-charlotte');
  assert.equal(configuration({ ASSEMBLYAI_VOICE_ID: ' aai-nancy ' }).voice, 'aai-nancy');
  stub(t, async (_url, init) => {
    assert.equal(JSON.parse(init.body).voice_id, 'aai-charlotte');
    return new Response('RIFF-fixture', { headers: { 'content-type': 'audio/wav', 'x-tts-voice-id': 'aai-charlotte' } });
  });
  assert.equal((await synthesize(configuration({}), 'Could we talk first?')).voiceVerified, true);
  globalThis.fetch = async () => new Response('RIFF-fixture', { headers: { 'content-type': 'audio/wav', 'x-tts-voice-id': 'aai-selena' } });
  await assert.rejects(synthesize(configuration({}), 'Could we talk first?'), /different voice/);
});

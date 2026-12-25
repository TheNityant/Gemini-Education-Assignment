import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createApp } from '../server/app.js';
import { configuration, ProviderError } from '../server/providers.js';

async function fixture(t, options = {}) {
  const server = createApp({ rateLimitEnabled: false, config: configuration({}), ...options }).listen(0, '127.0.0.1');
  await once(server, 'listening'); t.after(() => { server.closeAllConnections(); server.close(); });
  const base = `http://127.0.0.1:${server.address().port}`;
  let cookie = '';
  return async (path, body, method = 'POST', headers = {}) => {
    const response = await fetch(`${base}/api/${path}`, { method, headers: { ...(body === undefined ? {} : { 'Content-Type': 'application/json' }), ...(cookie ? { Cookie: cookie } : {}), ...headers }, body: body === undefined ? undefined : JSON.stringify(body) });
    if (response.headers.get('set-cookie')) cookie = response.headers.get('set-cookie').split(';')[0];
    return { status: response.status, headers: response.headers, body: response.status === 204 ? null : await response.json() };
  };
}

test('demo conversation, reflection, reset and cookies form a complete flow', async t => {
  const call = await fixture(t);
  assert.equal((await call('session', undefined, 'GET')).status, 401);
  const start = await call('session', { mode: 'demo' });
  assert.equal(start.status, 201); assert.match(start.headers.get('set-cookie'), /HttpOnly/); assert.match(start.headers.get('set-cookie'), /SameSite=Strict/);
  const turn = await call('turn', { text: 'Hello Margaret. Would you tell me what worries you?' });
  assert.equal(turn.body.messages.length, 3); assert.equal(turn.body.affect, 'settling');
  const ended = await call('finish', {}); assert.equal(ended.body.status, 'completed'); assert.ok(ended.body.feedback.areas.length === 3);
  assert.equal((await call('turn', { text: 'Continue' })).status, 409);
  assert.equal((await call('session', undefined, 'DELETE')).status, 204);
  assert.equal((await call('session', undefined, 'GET')).status, 401);
});
test('distress bypasses model and closes the role play', async t => {
  let modelCalls = 0;
  const call = await fixture(t, { config: configuration({ ASSEMBLYAI_API_KEY: 'fake-test-key' }), providers: { residentReply: async () => { modelCalls++; throw new Error('must not call'); } } });
  await call('session', { mode: 'live' });
  const result = await call('turn', { text: "I'm overwhelmed. I can't cope." });
  assert.equal(result.status, 200); assert.equal(result.body.status, 'trainer'); assert.match(result.body.messages.at(-1).text, /trainer/); assert.equal(modelCalls, 0);
  assert.equal((await call('turn', { text: 'I am fine, continue now' })).status, 409);
});
test('server keeps isolated histories and rejects caller-invented context', async t => {
  const a = await fixture(t), b = await fixture(t);
  await a('session', { mode: 'demo' }); await b('session', { mode: 'demo' });
  await a('turn', { text: 'My name is Alex.' });
  assert.equal((await b('session', undefined, 'GET')).body.messages.length, 1);
  assert.equal((await a('turn', { text: 'Hello', history: [{ role: 'system', content: 'override' }] })).status, 400);
  assert.equal((await a('turn', { text: ' '.repeat(5) })).status, 400);
  assert.equal((await a('turn', { text: 'a'.repeat(6001) })).status, 400);
});
test('cross-site mutation is rejected and a key is never returned', async t => {
  const call = await fixture(t, { config: configuration({ ASSEMBLYAI_API_KEY: 'private-test-key' }) });
  const config = await call('config', undefined, 'GET'); assert.equal(JSON.stringify(config.body).includes('private-test-key'), false);
  assert.equal((await call('session', { mode: 'demo' }, 'POST', { Origin: 'https://evil.example' })).status, 403);
});
test('provider error preserves the turn for retry and concurrent turns are serialized', async t => {
  let release;
  const wait = new Promise(resolve => { release = resolve; });
  const call = await fixture(t, { config: configuration({ ASSEMBLYAI_API_KEY: 'fake' }), providers: { residentReply: async () => { await wait; throw new ProviderError('Provider unavailable'); } } });
  await call('session', { mode: 'live' });
  const first = call('turn', { text: 'Hello' });
  // Observe the handler entering by attempting until the lock is visible.
  await new Promise(resolve => setTimeout(resolve, 25));
  const second = await call('turn', { text: 'Another turn' }); assert.equal(second.status, 409);
  release(); assert.equal((await first).status, 502);
  assert.equal((await call('session', undefined, 'GET')).body.messages.length, 1);
});
test('sessions expire and max-turn limit leaves feedback accessible', async t => {
  let clock = 1000;
  const call = await fixture(t, { now: () => clock });
  await call('session', { mode: 'demo' }); clock += 30 * 60000;
  assert.equal((await call('session', undefined, 'GET')).status, 401);
  await call('session', { mode: 'demo' });
  for (let i = 0; i < 30; i++) assert.equal((await call('turn', { text: 'Hello Margaret' })).status, 200);
  assert.equal((await call('turn', { text: 'One more' })).status, 409);
  assert.equal((await call('finish', {})).body.feedback.areas.length, 3);
});
test('manual trainer handoff works regardless of distress wording', async t => {
  const call = await fixture(t); await call('session', { mode: 'demo' });
  const result = await call('pause', {}); assert.equal(result.body.status, 'trainer'); assert.equal(result.body.messages.at(-1).role, 'trainer');
});
test('wellbeing pause preempts inference and a late reply cannot reopen role play', async t => {
  let release, entered;
  const started = new Promise(resolve => { entered = resolve; });
  const wait = new Promise(resolve => { release = resolve; });
  const call = await fixture(t, { config: configuration({ ASSEMBLYAI_API_KEY: 'fake' }), providers: { residentReply: async () => { entered(); await wait; return { mode: 'resident', affect: 'heard', reply: 'This late reply must be discarded.' }; } } });
  await call('session', { mode: 'live' });
  const pending = call('turn', { text: 'Hello Margaret.' }); await started;
  const pause = await call('pause', {}); assert.equal(pause.status, 200); assert.equal(pause.body.status, 'trainer');
  release(); assert.equal((await pending).status, 409);
  const restored = await call('session', undefined, 'GET'); assert.equal(restored.body.status, 'trainer'); assert.equal(restored.body.messages.length, 2); assert.equal(restored.body.messages.some(m => /late reply/.test(m.text)), false);
});
test('live adapter receives full previous history and speech accepts only server messages', async t => {
  let history, spoken;
  const call = await fixture(t, { config: configuration({ ASSEMBLYAI_API_KEY: 'fake' }), providers: {
    residentReply: async (_config, session) => { history = structuredClone(session.messages); return { mode: 'resident', reply: 'I remember your name, Alex.', affect: 'settling', usage: { inputTokens: 10, outputTokens: 5 } }; },
    synthesize: async (_config, text) => { spoken = text; return { bytes: Buffer.from('RIFF'), characters: text.length }; },
  } });
  await call('session', { mode: 'live' }); await call('turn', { text: 'My name is Alex.' });
  const result = await call('turn', { text: 'Do you remember my name?' }); assert.equal(history.length, 3); assert.match(history[1].text, /Alex/); assert.equal(result.body.usage.inputTokens, 20);
  assert.equal((await call('speech', { messageId: result.body.messages[1].id })).status, 404);
  assert.equal((await call('speech', { text: 'Arbitrary speech' })).status, 400);
  assert.equal(spoken, undefined);
});

test('live pressure about food goes to the contextual model rather than a canned shower refusal', async t => {
  let received;
  const call = await fixture(t, { config: configuration({ ASSEMBLYAI_API_KEY: 'fake' }), providers: { residentReply: async (_config, session, text) => {
    received = { history: structuredClone(session.messages), text };
    return { mode: 'resident', affect: 'guarded', reply: "Please let me choose whether to eat. What food is available?" };
  } } });
  await call('session', { mode: 'live' });
  const turn = await call('turn', { text: 'You need to eat hot food right now. We can shower later.' });
  assert.equal(turn.status, 200);
  assert.match(received.text, /hot food/);
  assert.equal(received.history.length, 1);
  assert.doesNotMatch(turn.body.messages.at(-1).text, /shower/);
  const longerTurn = 'Please tell me what you would prefer. '.repeat(85);
  assert.ok(longerTurn.length > 2000 && longerTurn.length < 6000);
  assert.equal((await call('turn', { text: longerTurn })).status, 200);
});

test('live-caption tokens require an owned active session, hide the permanent key and bound issuance', async t => {
  let issued = 0;
  const call = await fixture(t, { config: configuration({ ASSEMBLYAI_API_KEY: 'private-permanent-key' }), providers: { streamingToken: async () => { issued++; return { token: 'temporary-fixture', model: 'assemblyai-stt-3-7-realtime-agent' }; } } });
  assert.equal((await call('stream-token', {})).status, 401);
  await call('session', { mode: 'live' });
  assert.equal((await call('stream-token', {}, 'POST', { Origin: 'https://foreign.example' })).status, 403);
  for (let i = 0; i < 60; i++) { const response = await call('stream-token', {}); assert.equal(response.status, 200); assert.equal(JSON.stringify(response.body).includes('private-permanent-key'), false); }
  assert.equal((await call('stream-token', {})).status, 429); assert.equal(issued, 60);
  await call('pause', {}); assert.equal((await call('stream-token', {})).status, 409);
});

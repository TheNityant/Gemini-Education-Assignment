import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createApp } from '../server/app.js';
import { configuration, ProviderError } from '../server/providers.js';
import { diagnoseApp } from '../server/app-diagnostics.js';

test('running-app diagnostic checks a real API session and cleans up without altering a browser session', async t => {
  const store = new Map(); let fail = false;
  const server = createApp({ rateLimitEnabled: false, sessionStore: store, config: configuration({ ASSEMBLYAI_API_KEY: 'fixture-key' }), providers: { residentReply: async () => {
    if (fail) throw new ProviderError('Fixture reply failed. Reference: fixture.');
    return { mode: 'resident', affect: 'heard', reply: 'A cup of tea would be nice.' };
  } } }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => { server.closeAllConnections(); server.close(); });
  const base = `http://127.0.0.1:${server.address().port}`;
  const originalSession = await fetch(`${base}/api/session`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"mode":"live"}' });
  const browserCookie = originalSession.headers.get('set-cookie').split(';')[0];
  const passed = await diagnoseApp(base);
  assert.equal(passed.staleBackend, false);
  assert.equal(passed.validApplicationReply, true);
  assert.equal(passed.cleanupStatus, 204);
  assert.equal(store.size, 1);
  assert.doesNotMatch(JSON.stringify(passed), /fixture-key|A cup of tea|margaret_session/);
  fail = true;
  const failed = await diagnoseApp(base);
  assert.equal(failed.turnStatus, 502);
  assert.equal(failed.validApplicationReply, false);
  assert.equal(failed.cleanupStatus, 204);
  assert.equal(store.size, 1);
  const original = await fetch(`${base}/api/session`, { headers: { Cookie: browserCookie } });
  assert.equal((await original.json()).messages.length, 1);
});

test('a stale backend is reported before creating or billing a model turn', async () => {
  let calls = 0;
  const report = await diagnoseApp('http://localhost:3000', async () => { calls++; return new Response('{"liveAvailable":true,"llmProvider":"nebius"}'); });
  assert.equal(report.staleBackend, true);
  assert.equal(calls, 1);
  assert.match(report.error, /old backend/);
});

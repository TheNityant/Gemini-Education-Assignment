import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import { SQLiteSessionStore } from '../server/session-store.js';
import { createApp } from '../server/app.js';
import { configuration } from '../server/providers.js';

test('cookie-owned conversation, feedback and deletion survive API restarts; expiry still wins', async t => {
  const folder = await mkdtemp(join(tmpdir(), 'carefully-store-'));
  const file = join(folder, 'sessions.sqlite');
  let clock = Date.now(), store, server, base, cookie = '';
  async function start() {
    store = new SQLiteSessionStore(file);
    server = createApp({ sessionStore: store, now: () => clock, rateLimitEnabled: false, config: configuration({}) }).listen(0, '127.0.0.1');
    await once(server, 'listening'); base = `http://127.0.0.1:${server.address().port}`;
  }
  async function stop() { if (server) { server.closeAllConnections(); await new Promise(r => server.close(r)); server = null; } if (store) { store.close(); store = null; } }
  t.after(async () => { await stop(); await rm(folder, { recursive: true, force: true }); });
  async function call(path, body, method = 'POST', useCookie = true) {
    const response = await fetch(`${base}/api/${path}`, { method, headers: { 'Content-Type': 'application/json', ...(useCookie && cookie ? { Cookie: cookie } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
    if (response.headers.get('set-cookie')) cookie = response.headers.get('set-cookie').split(';')[0];
    return { status: response.status, body: response.status === 204 ? null : await response.json() };
  }
  await start();
  await call('session', { mode: 'demo' });
  await call('turn', { text: 'My name is Alex. Would you like some soup?' });
  const before = (await call('session', undefined, 'GET')).body;
  const token = cookie.split('=')[1];
  const stored = store.db.prepare('SELECT token_hash, payload FROM sessions').get();
  assert.notEqual(stored.token_hash, token);
  assert.equal(stored.payload.includes(token), false);
  assert.equal('audio' in JSON.parse(stored.payload), false);
  assert.equal('busy' in JSON.parse(stored.payload), false);
  await stop(); await start();
  const restored = await call('session', undefined, 'GET');
  assert.equal(restored.status, 200);
  assert.deepEqual(restored.body.messages, before.messages);
  assert.equal((await call('session', undefined, 'GET', false)).status, 401, 'a different browser has no access');
  assert.equal(store.get(token).busy, false);
  clock += 20000;
  const ended = await call('finish', {});
  assert.equal(ended.body.endedAt, clock);
  await stop(); await start();
  assert.deepEqual((await call('session', undefined, 'GET')).body.feedback, ended.body.feedback);
  assert.equal((await call('session', undefined, 'DELETE')).status, 204);
  await stop(); await start();
  assert.equal((await call('session', undefined, 'GET')).status, 401);
  await call('session', { mode: 'demo' });
  await stop(); await start();
  clock += 30 * 60000;
  assert.equal((await call('session', undefined, 'GET')).status, 401);
  assert.equal(store.size, 0);
});

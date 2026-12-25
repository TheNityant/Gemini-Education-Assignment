import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { createVercelHandler } from '../server/vercel-handler.js';
import { createApp } from '../server/app.js';
import { configuration } from '../server/providers.js';

test('single-function routing preserves cookies, JSON and raw audio; unknown API paths stay JSON', async t => {
  let raw;
  const config = configuration({ ASSEMBLYAI_API_KEY: 'fictional-key' });
  const handler = createVercelHandler({ getApp: async () => createApp({ config, serveFrontend: false, rateLimitEnabled: false, providers: { transcribe: async (_config, bytes) => { raw = bytes; return { text: 'Hello Margaret.', seconds: 1 }; } } }) });
  const server = createServer(handler).listen(0, '127.0.0.1'); await once(server, 'listening');
  t.after(() => { server.closeAllConnections(); server.close(); });
  const base = `http://127.0.0.1:${server.address().port}`; let cookie;
  async function request(endpoint, body) {
    const response = await fetch(`${base}/api/index?endpoint=${endpoint}`, { method: body === undefined ? 'GET' : 'POST', headers: { Origin: base, ...(cookie ? { Cookie: cookie } : {}), ...(body === undefined ? {} : { 'Content-Type': Buffer.isBuffer(body) ? 'audio/webm' : 'application/json' }) }, body: body === undefined ? undefined : Buffer.isBuffer(body) ? body : JSON.stringify(body) });
    if (response.headers.get('set-cookie')) cookie = response.headers.get('set-cookie').split(';')[0];
    return { status: response.status, body: await response.json() };
  }
  assert.equal((await request('health')).status, 200);
  assert.equal((await request('session', { mode: 'live' })).status, 201);
  assert.equal((await request('session')).body.messages.length, 1);
  const bytes = Buffer.alloc(500, 123);
  assert.equal((await request('transcribe', bytes)).body.text, 'Hello Margaret.');
  assert.deepEqual(raw, bytes);
  assert.equal((await request('unknown')).status, 404);
});

test('missing cloud configuration is recoverable and does not expose a connection string', async t => {
  const handler = createVercelHandler({ getApp: async () => { throw new Error('postgresql://private:password@secret.example/db'); } });
  const server = createServer(handler).listen(0, '127.0.0.1'); await once(server, 'listening');
  t.after(() => { server.closeAllConnections(); server.close(); });
  const response = await fetch(`http://127.0.0.1:${server.address().port}/api/config`);
  assert.equal(response.status, 503); assert.doesNotMatch(await response.text(), /password|secret.example/);
});

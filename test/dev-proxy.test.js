import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer, loadConfigFromFile } from 'vite';
import { createApp } from '../server/app.js';
import { configuration } from '../server/providers.js';

test('Vite proxy preserves browser origin for session, turn and finish; foreign origins stay blocked', async t => {
  const api = createApp({ rateLimitEnabled: false, config: configuration({}) }).listen(0, '127.0.0.1');
  await once(api, 'listening');
  t.after(() => { api.closeAllConnections(); api.close(); });
  const loaded = await loadConfigFromFile({ command: 'serve', mode: 'test' });
  assert.ok(loaded);
  const proxyRule = loaded.config.server.proxy['/api'];
  assert.equal(proxyRule.changeOrigin, false);
  const vite = await createServer({
    configFile: false,
    server: {
      host: '127.0.0.1', port: 0, hmr: false,
      proxy: { '/api': { ...proxyRule, target: `http://127.0.0.1:${api.address().port}` } },
    },
  });
  t.after(() => vite.close());
  await vite.listen();
  const origin = `http://127.0.0.1:${vite.httpServer.address().port}`;
  let cookie = '';
  async function call(path, body, requestOrigin = origin) {
    const response = await fetch(`${origin}/api/${path}`, {
      method: 'POST',
      headers: { Origin: requestOrigin, 'Sec-Fetch-Site': 'same-origin', 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) },
      body: JSON.stringify(body),
    });
    if (response.headers.get('set-cookie')) cookie = response.headers.get('set-cookie').split(';')[0];
    return { status: response.status, body: await response.json() };
  }
  assert.equal((await call('session', { mode: 'demo' })).status, 201);
  const turn = await call('turn', { text: 'Hello Margaret, my name is Alex.' });
  assert.equal(turn.status, 200);
  assert.equal(turn.body.messages.length, 3);
  assert.equal((await call('finish', {})).status, 200);
  assert.equal((await call('session', { mode: 'demo' }, 'https://untrusted.example')).status, 403);
});

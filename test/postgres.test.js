import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { once } from 'node:events';
import { Pool } from 'pg';
import { PostgresSessionStore } from '../server/postgres-store.js';
import { createApp, MAX_AUDIO_BYTES } from '../server/app.js';
import { configuration, ProviderError } from '../server/providers.js';
import { sessionHash } from '../server/session-repository.js';

const connectionString = process.env.TEST_DATABASE_URL;
test('Postgres coordinates independent API instances, pause/delete races, usage, expiry and rate limits', { skip: !connectionString }, async t => {
  const pool = new Pool({ connectionString, max: 5 });
  t.after(() => pool.end());
  // Use a dedicated test database only: these fixture tables are reset.
  await pool.query(await readFile(new URL('../database/schema.sql', import.meta.url), 'utf8'));
  await pool.query('TRUNCATE carefully.sessions, carefully.rate_limits');
  let clock = Date.now(), modelCalls = 0;
  const waiting = new Map();
  const providers = {
    residentReply: async (_config, _session, text) => {
      modelCalls++;
      if (text === 'provider failure') throw new ProviderError('Simulated provider failure');
      if (waiting.has(text)) { waiting.get(text).entered(); await waiting.get(text).promise; }
      return { mode: 'resident', affect: 'settling', reply: 'Could we take our time?', usage: { inputTokens: 10, outputTokens: 5 } };
    },
    synthesize: async (_config, text) => {
      if (waiting.has('speech')) { waiting.get('speech').entered(); await waiting.get('speech').promise; }
      return { bytes: Buffer.from('RIFF-fixture'), characters: text.length };
    },
    transcribe: async () => { if (waiting.has('transcribe')) { waiting.get('transcribe').entered(); await waiting.get('transcribe').promise; } return { text: 'Hello Margaret.', seconds: 2 }; },
  };
  function gate(name) { let enter, release; const entered = new Promise(r => { enter = r; }); const promise = new Promise(r => { release = r; }); waiting.set(name, { entered: enter, promise }); return { entered, release: () => { release(); waiting.delete(name); } }; }
  const servers = [];
  async function instance() {
    const store = new PostgresSessionStore(pool, { now: () => clock });
    const server = createApp({ sessionStore: store, now: () => clock, rateLimitEnabled: false, config: configuration({ ASSEMBLYAI_API_KEY: 'fictional-test-key' }), providers }).listen(0, '127.0.0.1');
    await once(server, 'listening'); servers.push(server);
    return { base: `http://127.0.0.1:${server.address().port}`, store };
  }
  t.after(() => { for (const s of servers) { s.closeAllConnections(); s.close(); } });
  const a = await instance(), b = await instance(); let cookie;
  async function call(instance, path, body, method = 'POST', overrideCookie = cookie) {
    const audio = Buffer.isBuffer(body);
    const response = await fetch(`${instance.base}/api/${path}`, { method, headers: { ...(overrideCookie ? { Cookie: overrideCookie } : {}), ...(body === undefined ? {} : { 'Content-Type': audio ? 'audio/webm' : 'application/json' }) }, body: body === undefined ? undefined : audio ? body : JSON.stringify(body) });
    if (response.headers.get('set-cookie')) cookie = response.headers.get('set-cookie').split(';')[0];
    return { status: response.status, body: response.status === 204 ? null : response.headers.get('content-type')?.startsWith('audio/') ? Buffer.from(await response.arrayBuffer()) : await response.json() };
  }
  await call(a, 'session', { mode: 'live' });
  const token = cookie.split('=')[1];
  await call(a, 'turn', { text: 'My name is Alex.' });
  assert.equal((await call(b, 'session', undefined, 'GET')).body.messages.length, 3, 'cold instance restores history');
  assert.equal((await call(b, 'session', undefined, 'GET', '')).status, 401);
  const row = (await pool.query('SELECT * FROM carefully.sessions')).rows[0];
  assert.equal(row.token_hash, sessionHash(token)); assert.equal(JSON.stringify(row).includes(token), false);
  assert.equal('audio' in row.payload, false); assert.equal('busy' in row.payload, false);
  assert.equal((await call(a, 'turn', { text: 'provider failure' })).status, 502);
  assert.equal((await call(b, 'session', undefined, 'GET')).body.messages.length, 3);
  const model = gate('wait');
  const pending = call(a, 'turn', { text: 'wait' }); await model.entered;
  assert.equal((await call(b, 'turn', { text: 'second' })).status, 409, 'another instance respects the lease');
  assert.equal((await call(b, 'pause', {})).body.status, 'trainer'); model.release();
  assert.equal((await pending).status, 409, 'late output cannot reopen a paused session');
  assert.equal((await call(a, 'session', undefined, 'GET')).body.messages.length, 4);
  assert.equal((await call(a, 'turn', { text: 'continue' })).status, 409);

  await call(a, 'session', { mode: 'live' });
  const start = (await call(b, 'session', undefined, 'GET')).body;
  const speech = gate('speech'); const speaking = call(a, 'speech', { messageId: start.messages[0].id }); await speech.entered;
  assert.equal((await call(b, 'turn', { text: 'Please take your time.' })).status, 200, 'speech does not block dialogue');
  speech.release(); assert.equal((await speaking).status, 200);
  const merged = (await call(a, 'session', undefined, 'GET')).body;
  assert.equal(merged.messages.length, 3, 'speech usage cannot overwrite concurrent dialogue');
  assert.equal(merged.usage.inputTokens, 10); assert.ok(merged.usage.speechCharacters > 0);
  assert.equal((await call(a, 'speech', { messageId: merged.messages[1].id })).status, 404);
  assert.equal((await call(a, 'transcribe', Buffer.alloc(MAX_AUDIO_BYTES + 1))).status, 413);
  const stt = gate('transcribe'); const recognising = call(a, 'transcribe', Buffer.alloc(500)); await stt.entered;
  await call(b, 'pause', {}); stt.release(); assert.equal((await recognising).status, 409);

  await call(a, 'session', { mode: 'live' });
  const deletion = gate('delete race'); const late = call(a, 'turn', { text: 'delete race' }); await deletion.entered;
  await call(b, 'session', undefined, 'DELETE'); deletion.release(); assert.equal((await late).status, 409);
  assert.equal((await call(a, 'session', undefined, 'GET')).status, 401);
  await call(a, 'session', { mode: 'live' });
  const orphan = gate('orphan'); const abandoned = call(a, 'turn', { text: 'orphan' }); await orphan.entered;
  clock += 180001;
  assert.equal((await call(b, 'turn', { text: 'Recovered after interrupted request.' })).status, 200);
  orphan.release(); assert.equal((await abandoned).status, 409, 'expired work cannot commit after its replacement');
  assert.equal((await call(a, 'session', undefined, 'GET')).body.messages.length, 3);
  await call(a, 'session', { mode: 'demo' });
  const ended = await call(a, 'finish', {});
  assert.deepEqual((await call(b, 'session', undefined, 'GET')).body.feedback, ended.body.feedback);
  clock += 30 * 60000; assert.equal((await call(b, 'session', undefined, 'GET')).status, 401);

  const limits = await Promise.all(Array.from({ length: 81 }, (_, i) => (i % 2 ? a.store : b.store).rateLimit('fictional-ip', clock)));
  assert.equal(limits.filter(r => r.allowed).length, 80, 'rate limits are shared across instances');
  clock += 60000; assert.equal((await a.store.rateLimit('fictional-ip', clock)).allowed, true);
  assert.ok(modelCalls > 0);
});

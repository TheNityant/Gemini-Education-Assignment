import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createApp } from '../server/app.js';
import { configuration } from '../server/providers.js';

test('voice-turn API path connects transcription, contextual history, speech, trainer handoff and feedback', async t => {
  const originalFetch = globalThis.fetch;
  const modelRequests = [], spokenTexts = [], sttCalls = [];
  const json = body => new Response(JSON.stringify(body), { headers: { 'Content-Type': 'application/json' } });
  globalThis.fetch = async (url, options = {}) => {
    if (String(url).startsWith('http://127.0.0.1:')) return originalFetch(url, options);
    if (url === 'https://api.assemblyai.com/v2/upload') { sttCalls.push('upload'); assert.ok(Buffer.isBuffer(options.body)); return json({ upload_url: 'https://fixture.invalid/fictional-audio' }); }
    if (url === 'https://api.assemblyai.com/v2/transcript') { sttCalls.push('submit'); return json({ id: 'fixture-transcript' }); }
    if (url === 'https://api.assemblyai.com/v2/transcript/fixture-transcript') {
      if (options.method === 'DELETE') { sttCalls.push('delete'); return json({}); }
      sttCalls.push('poll'); return json({ status: 'completed', text: 'Hello Margaret. My name is Alex. Would you like soup instead?', audio_duration: 3 });
    }
    if (url === 'https://llmgw.us.assemblyai.com/v1/chat/completions') {
      const body = JSON.parse(options.body); modelRequests.push(body);
      const pressure = body.messages.at(-1).content.includes('You must');
      return json({ choices: [{ message: { content: JSON.stringify({ mode: 'resident', affect: pressure ? 'guarded' : 'heard', reply: pressure ? "Please let me decide whether to eat. What is on offer?" : 'Some soup would be lovely, Alex. What kind is it?' }) } }], usage: { input_tokens: 40, output_tokens: 20 } });
    }
    if (url === 'https://tts.us.assemblyai.com/v1/speech') {
      spokenTexts.push(JSON.parse(options.body).text);
      // Contract bytes only; this is not a generated or playable voice recording.
      return new Response('RIFF-contract-fixture', { headers: { 'Content-Type': 'audio/wav' } });
    }
    throw new Error('Unexpected fixture endpoint');
  };
  t.after(() => { globalThis.fetch = originalFetch; });
  const server = createApp({ rateLimitEnabled: false, config: configuration({ ASSEMBLYAI_API_KEY: 'fake-contract-key' }) }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => { server.closeAllConnections(); server.close(); });
  const base = `http://127.0.0.1:${server.address().port}`;
  let cookie;
  async function call(path, body, audio = false) {
    const response = await fetch(`${base}/api/${path}`, { method: 'POST', headers: { 'Content-Type': audio ? 'audio/webm' : 'application/json', Origin: base, ...(cookie ? { Cookie: cookie } : {}) }, body: audio ? body : JSON.stringify(body) });
    if (response.headers.get('set-cookie')) cookie = response.headers.get('set-cookie').split(';')[0];
    assert.equal(response.status, path === 'session' ? 201 : 200);
    return response.headers.get('content-type')?.startsWith('audio/') ? Buffer.from(await response.arrayBuffer()) : response.json();
  }
  const started = await call('session', { mode: 'live' });
  await call('speech', { messageId: started.messages[0].id });
  const recognition = await call('transcribe', Buffer.alloc(500), true);
  assert.deepEqual(sttCalls, ['upload', 'submit', 'poll', 'delete']);
  const reply = await call('turn', { text: recognition.text });
  assert.match(reply.messages.at(-1).text, /soup/);
  assert.equal(reply.affect, 'heard');
  const bytes = await call('speech', { messageId: reply.messages.at(-1).id });
  assert.match(bytes.toString(), /^RIFF/);
  await call('speech', { messageId: reply.messages.at(-1).id });
  assert.equal(spokenTexts.length, 2, 'replay uses the cache');
  const pressure = await call('turn', { text: 'You must eat your food right now.' });
  assert.equal(pressure.affect, 'guarded');
  assert.match(modelRequests.at(-1).messages.map(m => m.content).join('\n'), /My name is Alex/);
  assert.equal(modelRequests.length, 2);
  const support = await call('turn', { text: "I'm overwhelmed. I can't cope." });
  assert.equal(support.status, 'trainer');
  assert.equal(modelRequests.length, 2, 'explicit distress bypasses the model');
  await call('speech', { messageId: support.messages.at(-1).id });
  assert.match(spokenTexts.at(-1), /stepping out.*trainer/s);
  const reflection = await call('finish', {});
  assert.deepEqual(reflection.feedback.areas.map(a => a.name), ['Communication', 'Consent', 'Dignity']);
  const evidence = reflection.feedback.areas.flatMap(a => [...a.observed, ...(a.concern || [])]);
  assert.ok(evidence.every(e => reflection.messages.some(m => m.role === 'student' && m.id === e.messageId && m.text === e.quote)));
  assert.equal(reflection.usage.transcriptionSeconds, 3);
  assert.equal(reflection.usage.inputTokens, 80);
});

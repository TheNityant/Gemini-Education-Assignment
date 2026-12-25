import test from 'node:test';
import assert from 'node:assert/strict';
import { transformWithOxc } from 'vite';
import { readFile } from 'node:fs/promises';

test('microphone previews use real samples, replace partial turns, finalize text, and fall back safely', async t => {
  const old = new Map();
  const set = (key, value) => { old.set(key, Object.getOwnPropertyDescriptor(globalThis, key)); Object.defineProperty(globalThis, key, { value, writable: true, configurable: true }); };
  t.after(() => { for (const [key, descriptor] of old) if (descriptor) Object.defineProperty(globalThis, key, descriptor); else delete globalThis[key]; });
  let closed = 0, failToken = false, connections = 0;
  const node = () => ({ connect() {}, disconnect() {} });
  class Context {
    sampleRate = 16000; audioWorklet = { addModule: async () => {} };
    async resume() {} async close() { closed++; }
    createMediaStreamSource() { return node(); }
    createAnalyser() { return { ...node(), fftSize: 256, getFloatTimeDomainData: samples => samples.fill(.1) }; }
    createGain() { return { ...node(), gain: { value: 0 } }; }
  }
  class Worklet { port = { onmessage: null, postMessage: () => this.port.onmessage?.({ data: 'flushed' }) }; connect() {} disconnect() {} }
  class Socket {
    static OPEN = 1; readyState = 1; bufferedAmount = 0;
    constructor() { connections++; queueMicrotask(() => { this.onmessage?.({ data: JSON.stringify({ type: 'Begin' }) }); this.onmessage?.({ data: JSON.stringify({ type: 'Turn', turn_order: 0, transcript: 'Hello' }) }); this.onmessage?.({ data: JSON.stringify({ type: 'Turn', turn_order: 0, transcript: 'Hello Margaret.' }) }); }); }
    send(message) { if (JSON.parse(message).type === 'Terminate') queueMicrotask(() => { this.onmessage?.({ data: JSON.stringify({ type: 'Turn', turn_order: 1, transcript: 'Could we wait?' }) }); this.onmessage?.({ data: JSON.stringify({ type: 'Termination' }) }); }); }
    close() { this.readyState = 3; this.onclose?.(); }
  }
  set('AudioContext', Context); set('window', { AudioContext: Context, setTimeout, clearTimeout }); set('AudioWorkletNode', Worklet); set('WebSocket', Socket);
  set('requestAnimationFrame', () => 1); set('cancelAnimationFrame', () => {});
  set('fetch', async () => new Response(JSON.stringify({ token: 'temporary-fixture', model: 'fixture-model' }), { status: failToken ? 503 : 200 }));
  const compiled = (await transformWithOxc(await readFile(new URL('../src/microphone.ts', import.meta.url), 'utf8'), 'microphone.ts', {})).code;
  const { microphonePreview, captionText } = await import(`data:text/javascript;base64,${Buffer.from(compiled).toString('base64')}`);
  const levels = [], captions = [], statuses = [];
  const preview = await microphonePreview({}, true, value => levels.push(value), value => captions.push(value), value => statuses.push(value));
  assert.ok(levels[0] > 0, 'meter is derived from microphone samples');
  assert.equal(captions.at(-1), 'Hello Margaret.', 'partial updates replace the same turn');
  assert.equal(await preview.finish(), 'Hello Margaret. Could we wait?');
  assert.equal(levels.at(-1), 0);
  assert.equal(closed, 1);
  assert.equal(captionText(new Map([[1, 'second'], [0, 'first']])) , 'first second');
  failToken = true;
  const fallback = await microphonePreview({}, true, () => {}, () => {}, value => statuses.push(value));
  assert.equal(await fallback.finish(), null); assert.match(statuses.at(-1), /unavailable/);
  const meterOnly = await microphonePreview({}, false, () => {}, () => {}, () => {}); meterOnly.abort();
  assert.equal(connections, 1, 'meter-only and token failure do not open extra streaming sessions');
});

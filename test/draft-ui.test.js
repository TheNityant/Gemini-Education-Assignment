import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { resolve, join } from 'node:path';
import { transformWithOxc } from 'vite';
import { JSDOM } from 'jsdom';

test('actual composer appends recordings, restores drafts, survives failure and sends while voice loads', async t => {
  const dom = new JSDOM('<div id="root"></div>', { url: 'http://localhost:3000' });
  const original = new Map();
  for (const [key, value] of Object.entries({ window: dom.window, document: dom.window.document, navigator: dom.window.navigator, HTMLElement: dom.window.HTMLElement, sessionStorage: dom.window.sessionStorage, IS_REACT_ACT_ENVIRONMENT: true })) {
    original.set(key, Object.getOwnPropertyDescriptor(globalThis, key));
    Object.defineProperty(globalThis, key, { value, configurable: true, writable: true });
  }
  dom.window.HTMLElement.prototype.scrollTo = () => {};
  dom.window.HTMLDialogElement.prototype.close = function () { this.open = false; };
  dom.window.HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  const { act } = await import('react');
  const { createRoot } = await import('react-dom/client');
  const folder = await mkdtemp(resolve('node_modules/.carefully-ui-'));
  let root;
  t.after(async () => { await act(async () => root?.unmount()); dom.window.close(); for (const [key, descriptor] of original) { if (descriptor) Object.defineProperty(globalThis, key, descriptor); else delete globalThis[key]; } await rm(folder, { recursive: true, force: true }); });
  const source = await readFile(resolve('src/App.tsx'), 'utf8');
  const compiled = (await transformWithOxc(source, 'App.tsx', { jsx: { runtime: 'automatic' } })).code;
  const helper = (await transformWithOxc(await readFile(resolve('src/microphone.ts'), 'utf8'), 'microphone.ts', {})).code;
  await writeFile(join(folder, 'microphone.mjs'), helper);
  const file = join(folder, 'App.mjs'); await writeFile(file, compiled.replace("'./microphone'", "'./microphone.mjs'").replace('"./microphone"', '"./microphone.mjs"'));
  const { default: App } = await import(pathToFileURL(file).href);
  const session = { mode: 'live', status: 'active', affect: 'guarded', createdAt: Date.now() - 1000, expiresAt: Date.now() + 1800000, messages: [{ id: 'opening', role: 'resident', text: 'Hello.', at: Date.now() - 1000 }] };
  let chunks = ['Hello Margaret.', 'Would you like some soup?'];
  let failTurn = true, failRestore = false, serveVoice = false;
  const submitted = [];
  const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
  original.set('fetch', Object.getOwnPropertyDescriptor(globalThis, 'fetch'));
  globalThis.fetch = async (url, options = {}) => {
    if (url === '/api/config') return json({ liveAvailable: true, voiceAvailable: true });
    if (url === '/api/session') return failRestore ? json({ error: 'Temporary session service error.' }, 503) : json(session);
    if (url === '/api/pause') return json({ ...session, status: 'trainer', messages: [...session.messages, { id: 'support', role: 'trainer', text: 'Please pause and contact your real trainer.', at: Date.now() }] });
    if (url === '/api/finish') return json({ ...session, status: 'completed', messages: [...session.messages, { id: 'student', role: 'student', text: submitted.at(-1), at: Date.now() }], feedback: { summary: 'Review your approach.', limitation: 'Wording only.', areas: [{ name: 'Consent', observed: [{ messageId: 'student', quote: submitted.at(-1) }], next: 'Keep offering a choice.' }] } });
    if (url === '/api/transcribe') return chunks.length ? json({ text: chunks.shift() }) : json({ error: 'Transcription unavailable.' }, 502);
    if (url === '/api/turn') {
      submitted.push(JSON.parse(options.body).text);
      if (failTurn) return json({ error: 'Margaret’s reply failed (provider HTTP 503). Please retry.' }, 502);
      return json({ ...session, messages: [...session.messages, { id: 'student', role: 'student', text: submitted.at(-1), at: Date.now() }, { id: 'reply', role: 'resident', text: 'What soup is on offer?', at: Date.now() }] });
    }
    if (url === '/api/speech' && serveVoice) return new Response('RIFF-fixture', { headers: { 'Content-Type': 'audio/wav' } });
    if (url === '/api/speech') return new Promise((_resolve, reject) => options.signal.addEventListener('abort', () => reject(new Error('aborted')), { once: true }));
    throw new Error(`Unexpected request: ${url}`);
  };
  class Recorder {
    static isTypeSupported() { return true; }
    state = 'inactive'; mimeType = 'audio/webm';
    start() { this.state = 'recording'; }
    stop() { this.state = 'inactive'; this.ondataavailable({ data: new Blob(['fictional fixture']) }); void this.onstop(); }
  }
  original.set('MediaRecorder', Object.getOwnPropertyDescriptor(globalThis, 'MediaRecorder'));
  globalThis.MediaRecorder = dom.window.MediaRecorder = Recorder;
  Object.defineProperty(dom.window.navigator, 'mediaDevices', { value: { getUserMedia: async () => ({ getTracks: () => [{ stop() {} }] }) } });
  async function settle(action = () => {}) { await act(async () => { action(); await new Promise(r => setTimeout(r, 10)); }); }
  async function mount() { root = createRoot(document.getElementById('root')); const { createElement } = await import('react'); await settle(() => root.render(createElement(App))); }
  const button = label => [...document.querySelectorAll('button')].find(b => b.textContent.trim() === label);
  const draft = () => document.querySelector('textarea');
  async function type(value) { await settle(() => { Object.getOwnPropertyDescriptor(dom.window.HTMLTextAreaElement.prototype, 'value').set.call(draft(), value); draft().dispatchEvent(new dom.window.Event('input', { bubbles: true })); }); }
  async function record() { await settle(() => button(draft().value ? 'Add recording' : 'Record a message').click()); await settle(() => button('Stop recording').click()); }
  await mount();
  await type('My name is Alex.');
  await record();
  assert.equal(draft().value, 'My name is Alex.\nHello Margaret.');
  assert.equal(document.activeElement, draft(), 'transcription focuses the enabled draft for review');
  await record();
  const expected = 'My name is Alex.\nHello Margaret.\nWould you like some soup?';
  assert.equal(draft().value, expected);
  await record(); // Failed transcription must keep everything already composed.
  assert.equal(draft().value, expected);
  await act(async () => root.unmount());
  await mount();
  assert.equal(draft().value, expected, 'reload restores the same-session draft');
  await settle(() => button('Send').click());
  assert.equal(draft().value, expected, 'failed model call preserves the full draft');
  assert.equal(submitted[0], expected);
  assert.equal(button('Send').disabled, false);
  failTurn = false;
  await settle(() => button('Send').click());
  assert.equal(draft().value, '');
  assert.equal(sessionStorage.getItem('carefully-draft'), null);
  await type('Could we sit together?');
  assert.equal(button('Send').disabled, false, 'pending speech synthesis must not block a new turn');
  assert.equal(button('Add recording').disabled, false);
  await settle(() => button('Send').click());
  assert.equal(submitted.at(-1), 'Could we sit together?');
  await type('a'.repeat(6001));
  assert.equal(draft().value.length, 6001, 'never truncate a draft silently');
  assert.equal(button('Send').disabled, true);
  assert.match(document.getElementById('draft-help').textContent, /Over 6,000/);
  await type('An unsent fictional draft.');
  const storedDraft = sessionStorage.getItem('carefully-draft');
  await act(async () => root.unmount());
  failRestore = true;
  await mount();
  assert.ok(button('Retry connection'));
  assert.equal(sessionStorage.getItem('carefully-draft'), storedDraft, 'temporary restore failures must not erase the draft');
  failRestore = false;
  await settle(() => button('Retry connection').click());
  assert.equal(draft().value, 'An unsent fictional draft.');

  let resolvePlayback;
  original.set('Audio', Object.getOwnPropertyDescriptor(globalThis, 'Audio'));
  globalThis.Audio = class {
    play() { assert.equal(this.playbackRate, 0.9); assert.equal(this.preservesPitch, true); return new Promise(resolve => { resolvePlayback = resolve; }); }
    pause() {}
  };
  serveVoice = true;
  await settle(() => button('Listen').click());
  assert.ok(button('Stop voice'));
  await settle(() => button('Stop voice').click());
  await settle(() => resolvePlayback());
  assert.equal(button('Stop voice'), undefined, 'late playback completion must not restore stopped voice state');
  assert.doesNotMatch(document.querySelector('.composer-status').textContent, /Margaret is speaking/);

  let grantPermission, tracksStopped = 0;
  navigator.mediaDevices.getUserMedia = () => new Promise(resolve => { grantPermission = resolve; });
  await settle(() => button('Add recording').click());
  await settle(() => button('Pause & seek trainer').click());
  assert.ok(document.querySelector('.trainer-panel'));
  await settle(() => grantPermission({ getTracks: () => [{ stop() { tracksStopped++; } }] }));
  assert.equal(tracksStopped, 1, 'permission granted after trainer pause must immediately release its microphone');
  assert.equal(button('Stop recording'), undefined);
  await act(async () => root.unmount());
  await mount();
  let denyPermission;
  navigator.mediaDevices.getUserMedia = () => new Promise((_resolve, reject) => { denyPermission = reject; });
  await settle(() => button(draft().value ? 'Add recording' : 'Record a message').click());
  await settle(() => button('Pause & seek trainer').click());
  await settle(() => denyPermission(new Error('Permission denied')));
  assert.ok(document.querySelector('.trainer-panel'));
  assert.doesNotMatch(document.body.textContent, /Microphone access was not available/, 'late permission rejection must not overwrite the support state');

  await act(async () => root.unmount());
  await mount();
  await type('Would you rather wait?');
  await settle(() => button('Send').click());
  await settle(() => button('Finish & reflect').click());
  assert.ok(document.querySelector('.reflection'));
  await settle(() => {
    const note = document.getElementById('reflection-note');
    Object.getOwnPropertyDescriptor(dom.window.HTMLTextAreaElement.prototype, 'value').set.call(note, 'I would ask what feels comfortable.');
    note.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
  });
  await settle(() => button('View this turn').click());
  assert.equal(document.activeElement.id, 'turn-student', 'feedback evidence returns focus to the quoted student turn');
  assert.ok(document.getElementById('turn-student').classList.contains('is-highlighted'));
  assert.equal(document.getElementById('turn-student').querySelector('p').textContent, 'Would you rather wait?');
  await settle(() => button('Your reflection').click());
  assert.equal(document.getElementById('reflection-note').value, 'I would ask what feels comfortable.', 'personal reflection survives reviewing the source turn');

});

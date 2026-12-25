export type MicrophonePreview = { finish: () => Promise<string | null>; abort: () => void };
// Turn replacements are keyed by provider turn_order, not concatenated on every partial.
export function captionText(turns: Map<number, string>) { return [...turns].sort(([a], [b]) => a - b).map(([, text]) => text).join(' ').trim(); }
export async function microphonePreview(stream: MediaStream, live: boolean, onLevel: (level: number) => void, onCaption: (text: string) => void, onStatus: (status: string) => void, signal?: AbortSignal): Promise<MicrophonePreview> {
  if (!window.AudioContext) { onStatus('Live captions unavailable in this browser. Text appears after stop.'); return { finish: async () => null, abort() {} }; }
  let context: AudioContext;
  try { context = new AudioContext({ sampleRate: 16000 }); } catch { context = new AudioContext(); }
  try { await context.resume(); } catch (error) { await context.close().catch(() => {}); throw error; }
  const source = context.createMediaStreamSource(stream), analyser = context.createAnalyser(); analyser.fftSize = 256; source.connect(analyser);
  let lastLevelAt = -Infinity;
  let stopped = false, frame = 0, socket: WebSocket | undefined, processor: AudioWorkletNode | undefined, sink: GainNode | undefined, valid = false, terminated = false;
  let done: (() => void) | undefined, flushed: (() => void) | undefined; const turns = new Map<number, string>();
  const samples = new Float32Array(analyser.fftSize);
  const draw = (time = performance.now()) => { if (stopped) return; if (time - lastLevelAt < 80) { frame = requestAnimationFrame(draw); return; } lastLevelAt = time; analyser.getFloatTimeDomainData(samples); const rms = Math.sqrt(samples.reduce((sum, v) => sum + v * v, 0) / samples.length); onLevel(Math.min(1, rms * 6)); frame = requestAnimationFrame(draw); }; draw();
  const stopCapture = () => { if (stopped) return; stopped = true; signal?.removeEventListener('abort', abort); cancelAnimationFrame(frame); onLevel(0); source.disconnect(); processor?.disconnect(); sink?.disconnect(); void context.close().catch(() => {}); };
  const abort = () => { stopCapture(); valid = false; if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify({ type: 'Terminate' })); socket?.close(); done?.(); };
  signal?.addEventListener('abort', abort, { once: true });
  if (signal?.aborted) { abort(); return { abort, finish: async () => null }; }
  if (live) {
    try {
      onStatus('Connecting live captions…');
      await context.audioWorklet.addModule('/pcm-worklet.js');
      const response = await fetch('/api/stream-token', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}', signal });
      if (!response.ok) throw new Error('stream unavailable');
      const { token, model } = await response.json(); if (stopped) throw new Error('cancelled');
      const url = new URL('wss://streaming.assemblyai.com/v3/ws');
      url.search = new URLSearchParams({ sample_rate: String(context.sampleRate), speech_model: model, token }).toString();
      socket = new WebSocket(url);
      await new Promise<void>((resolve, reject) => {
        const timer = window.setTimeout(() => { reject(new Error('stream timeout')); }, 6000);
        socket!.onmessage = event => {
          let value; try { value = JSON.parse(event.data); } catch { return; }
          if (value.type === 'Begin') { window.clearTimeout(timer); valid = true; onStatus('Live captions · review before sending'); resolve(); }
          if (value.type === 'Turn' && Number.isInteger(value.turn_order) && typeof value.transcript === 'string') { turns.set(value.turn_order, value.transcript); onCaption(captionText(turns)); }
          if (value.type === 'Termination') { terminated = true; done?.(); }
        };
        socket!.onerror = () => { window.clearTimeout(timer); valid = false; reject(new Error('stream failed')); done?.(); };
        socket!.onclose = () => { window.clearTimeout(timer); if (!terminated) { valid = false; onStatus('Live captions disconnected. Recording will be transcribed after stop.'); } reject(new Error('stream closed')); done?.(); };
      });
      processor = new AudioWorkletNode(context, 'microphone-pcm'); sink = context.createGain(); sink.gain.value = 0;
      processor.port.onmessage = event => { if (event.data === 'flushed') { flushed?.(); return; } if (!stopped && socket?.readyState === WebSocket.OPEN) { if (socket.bufferedAmount > 256000) { valid = false; socket.close(); return; } socket.send(event.data); } };
      source.connect(processor); processor.connect(sink); sink.connect(context.destination);
    } catch { valid = false; socket?.close(); onStatus('Live captions unavailable. Recording will be transcribed after stop.'); }
  } else onStatus('Microphone level · text appears after stop');
  return { abort, finish: async () => {
    if (processor) await new Promise<void>(resolve => { const timer = window.setTimeout(resolve, 250); flushed = () => { window.clearTimeout(timer); resolve(); }; processor!.port.postMessage('flush'); });
    stopCapture();
    if (socket?.readyState !== WebSocket.OPEN || !valid) { socket?.close(); return null; }
    await new Promise<void>(resolve => { const timer = window.setTimeout(resolve, 4000); done = () => { window.clearTimeout(timer); resolve(); }; socket!.send(JSON.stringify({ type: 'Terminate' })); });
    socket.close(); return valid && terminated && captionText(turns) ? captionText(turns) : null;
  } };
}

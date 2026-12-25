// Real microphone frames: 100 ms mono PCM16, never a simulated waveform.
class MicrophonePCM extends AudioWorkletProcessor {
  constructor() { super(); this.samples = []; this.frameSize = Math.round(sampleRate / 10); this.port.onmessage = event => { if (event.data === 'flush') { if (this.samples.length) { while (this.samples.length < Math.ceil(sampleRate / 20)) this.samples.push(0); const buffer = new ArrayBuffer(this.samples.length * 2), view = new DataView(buffer); this.samples.forEach((v, i) => view.setInt16(i * 2, Math.round(Math.max(-1, Math.min(1, v)) * 32767), true)); this.samples = []; this.port.postMessage(buffer, [buffer]); } this.port.postMessage('flushed'); } }; }
  process(inputs) {
    const channel = inputs[0]?.[0]; if (!channel) return true;
    for (const value of channel) this.samples.push(value);
    while (this.samples.length >= this.frameSize) {
      const frame = this.samples.splice(0, this.frameSize), buffer = new ArrayBuffer(frame.length * 2), view = new DataView(buffer);
      frame.forEach((value, index) => { const sample = Math.max(-1, Math.min(1, value)); view.setInt16(index * 2, sample < 0 ? sample * 32768 : sample * 32767, true); });
      this.port.postMessage(buffer, [buffer]);
    }
    return true;
  }
}
registerProcessor('microphone-pcm', MicrophonePCM);

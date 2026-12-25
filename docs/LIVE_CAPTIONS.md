# Microphone level and optional live captions

The recording control now has a level indicator driven by actual RMS microphone samples, not a decorative animation. Click Show transcript to expand the preview. Live captions are an opt-in checkbox, off by default; the meter needs no model or transcription calls. Caption text replaces previous partials by turn_order, so interim revisions do not duplicate words. Final confirmed text appends to the existing editable draft; it is never sent to Margaret automatically.

When enabled, a session-owned same-origin POST /api/stream-token exchanges the permanent server key for a temporary streaming-only token. The browser connects directly to AssemblyAI over WSS; Vercel is not a WebSocket proxy. Token redemption is bounded to 10 seconds and stream duration to 60 seconds, with a client-side 45-second recording limit. At most 60 issuance attempts are permitted per exercise. Tokens can be reused within their brief redemption window; this is not an authenticated evaluator gate or global spend cap.

AudioWorklet batches mono little-endian PCM16 into 100ms frames and flushes the final fragment. AudioContext requests 16kHz and reports its actual sample rate. Audio output is muted. Stop sends Terminate and waits up to four seconds for Termination. Pause, expiry, recording errors and unmount close preview resources. If the stream cannot connect, is interrupted, or does not confirm termination, the existing recording is transcribed after stop instead. A failed stream followed by fallback can incur both streaming and batch charges; the UI labels the fallback. No permanent key is exposed to the browser.

Streaming uses the configured ASSEMBLYAI_STREAMING_MODEL, default assemblyai-stt-3-7-realtime-agent. Account support and browser AudioWorklet/WSS access are necessary. Existing batch STT and Nebius replies remain unchanged. Streaming is billed for connection duration, including silence, rather than only spoken audio. At a $0.45/hour reference rate, two connected minutes cost $0.015 before model/TTS/hosting; verify your current account rate. Existing batch cost estimates apply with captions disabled. Streamed duration is not currently added to the app's batch transcriptionSeconds usage field; the provider dashboard remains the billing authority.

Sources checked 25 December 2026:
- https://www.assemblyai.com/docs/streaming/api-spec/generate-streaming-token
- https://www.assemblyai.com/docs/streaming/message-sequence
- https://www.assemblyai.com/docs/faq/how-does-universal-streaming-session-based-pricing-work
- https://www.assemblyai.com/docs/getting-started/models

Tests cover partial replacement, order, finalization, RMS-derived levels, stopping capture, token failure fallback, meter-only mode, authentication/origin/session guards, issuance limits and token scope. Existing draft/pause/retry tests exercise the real React component. These are controlled fixtures; actual physical microphone capture and a real streaming account need a deployed listening/accuracy check. No claim of perfect transcription or emotional assessment is made.

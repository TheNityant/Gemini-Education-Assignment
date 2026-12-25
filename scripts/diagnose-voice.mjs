import { mkdir, writeFile } from 'node:fs/promises';
import { configuration, synthesize } from '../server/providers.js';
const config = configuration();
if (!config.assemblyKey) { console.error('Configure ASSEMBLYAI_API_KEY privately in .env.'); process.exitCode = 1; }
else {
  const samples = {
    opening: "Oh, hello. I don't think I want a shower just now. It's rather cold in there.",
    boundary: "Please don't hurry me. I'd like you to listen to what I'm saying.",
    warmer: "That sounds more comfortable, thank you. Could we talk for a moment before I decide?",
  };
  console.log('Three short fictional voice auditions; normal TTS charges apply. No model calls.');
  await mkdir('data/voice-audition', { recursive: true });
  try {
    for (const [name, text] of Object.entries(samples)) {
      const result = await synthesize(config, text);
      const file = `data/voice-audition/${name}.wav`; await writeFile(file, result.bytes);
      console.log(JSON.stringify({ file, requestedVoice: config.voice, returnedVoice: result.voiceId, identityVerified: result.voiceVerified, characters: result.characters }));
    }
    console.log('Listen to all clips. Confirm mature female delivery, natural pauses, a firm boundary and warmth without sales-assistant cheerfulness. Identity verification is not proof of perceived age.');
  } catch { console.error('Voice audition failed. Check provider access and selected voice. No credentials are printed.'); process.exitCode = 1; }
}

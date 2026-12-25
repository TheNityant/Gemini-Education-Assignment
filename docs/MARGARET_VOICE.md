# Margaret voice acceptance - 26 December 2026

## Decision

Charlotte (`aai-charlotte`) is the documented candidate: AssemblyAI describes an older American woman with warm, rich tone and measured, articulate delivery. That is credible catalogue evidence for a mature female character, not proof that listeners will perceive age 82. The recruiter specifies an older resident but no accent. Artificial stuttering, constant confusion, pitch manipulation or an exaggerated frail performance is not required or added.

Official sources:
- https://www.assemblyai.com/docs/tts/voices
- https://www.assemblyai.com/docs/tts/prompting-guide

## Implementation

The default and environment example select aai-charlotte. Existing ASSEMBLYAI_VOICE_ID overrides remain authoritative: change the Production variable in Vercel if it still says aai-mary, then redeploy. Local .env also needs updating if it overrides the default. Start a fresh session after changing voice.

The HTTP request sends the documented voice_id, English and WAV output. The provider's X-TTS-Voice-Id is checked when returned; a different ID is rejected instead of silently playing another voice. A missing echo is marked unverified, not invented. /api/config exposes the requested voiceId (non-secret); fresh synthesis responses expose X-Practice-Voice-Id and X-Practice-Voice-Verified. A verified ID proves selection, not age or emotional realism. The character prompt already requests natural short clauses and ordinary punctuation without unsupported SSML or emotion tags.

## Listening gate

Run npm run diagnose:voice locally with the real AssemblyAI key privately in .env. It makes three short TTS requests, no LLM calls, and saves fictional samples under ignored data/voice-audition. Listen to opening.wav, boundary.wav and warmer.wav.

Accept only if all three sound like a plausible mature female resident: clear speech with natural pauses, a firm refusal without shouting, and warmer delivery without a receptionist's cheerful performance. Listen for pronunciation, unnatural hesitation, distortion and inconsistent timbre. If Charlotte fails, audition another older female catalogue voice; changing its ID is configuration only. Do not declare exact perceived age or emotions guaranteed by a catalogue tag.

No real-key audio audition was performed in this workspace. Implementation/identity contract tests can pass while the listening gate remains open. The applicant must listen in the AssemblyAI catalogue or the app before recording the final demo. Keep only fictional text in audition clips. Do not share API keys.

## Playback pacing

The applicant found Charlotte more suitable but too fast. Browser playback now uses playbackRate=0.9 with preservesPitch=true. This is a modest local playback adjustment, not an unsupported provider speed parameter or a change to the voice's age/pitch. It applies to playback and replay, adds no provider calls, and does not alter the transcript. Listen on the target browser before recording the final demo.

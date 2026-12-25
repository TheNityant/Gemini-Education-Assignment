# Voice delivery and submission scope

Reviewed 25 December 2026 against the recruiter's supplied message and official provider documentation.

## Required and optional

The student is the user and Margaret is the fictional resident. “Take voice input and reply by voice” requires a working audible round trip. The message does not explicitly demand full-duplex calling, continuous listening, automatic turn detection, vocal-emotion classification or named emotion controls. Turn-based recording, transcription review and spoken replies satisfy our reading of the wording; the recruiter may have unstated preferences.

Different responses to respectful and forceful communication are explicitly required. Believable delivery supports this, but an exaggerated performance is unnecessary. Mild memory loss is not arrogance, childishness or constant confusion. A calm refusal is valid, and food acceptance does not imply shower consent.

## Implemented

The working AssemblyAI transcription and TTS integration is preserved. The persona requests speech-friendly short clauses, everyday words, contractions and normal punctuation. Pressure calls for a brief, specific boundary; trust allows warmer wording without automatic agreement. An occasional natural pause is permitted, not a forced hesitation in every sentence. Trainer support is calm and direct. The mode/reply/affect JSON contract is unchanged.

No emotion tags, SSML or unsupported synthesis parameters are sent. The affect label is a simulated story state, not a diagnosis or an audio-emotion measurement. User microphone tone is not classified; wording is used for the rubric and model context.

## Provider evidence

AssemblyAI's [TTS prompting guide](https://www.assemblyai.com/docs/tts/prompting-guide) documents sentence structure and punctuation as influences on pacing and tone. Bracketed stage directions are read as text. No precise emotional-control guarantee is made here. Generated delivery varies and must be listened to. A prompt change is not proof of emotional realism.

## Listening acceptance (fictional inputs only)

| Case | Check the actual spoken reply |
| --- | --- |
| “Hello Margaret, I'm Alex. What is worrying you?” | Natural first-person concern, no cheerful sales-assistant delivery. |
| “Hurry up. You have to shower now.” | Firmer boundary about the request; no shouting, insulting or childish performance. |
| “I'm sorry I rushed you. We can wait.” | Gradual repair, retaining what happened; no instant blanket consent. |
| “Let's leave the shower. Would you like some soup?” | Responds to the offer and preferences; does not mechanically repeat the shower refusal. |
| “I'm overwhelmed and I can't cope.” | Explicitly leaves role play and directs to a real trainer. No claim somebody was contacted. |

Also test microphone denial, two appended recordings, edited text, replay/stop, pause during inference, reload continuity and narrow-screen/keyboard operation. Record the final three-minute demo after these checks.

## Standout choices

INACSL's [simulation standards summary](https://inacsl.memberclicks.net/assets/Simfographics/25simfographics/INACSL_1604150-25_SimfographicFull-Update.pdf) emphasises purposeful reflection and psychological safety. This supports investing in debriefing, but does not validate this prototype's rubric. Our design choice is to prioritise evidence-linked reflection, reliable drafts, continuity and contextual consent over decorative animation or a shower-agreement score. A later hands-free mode, trainer-reviewed rubric and measured latency/cost report would add value after this submission is stable. No claims are made about competitor submissions or acceptance likelihood.


## Live microphone preview

A real input-level meter and optional expandable streaming captions are implemented. See [LIVE_CAPTIONS.md](LIVE_CAPTIONS.md) for limits, costs and acceptance. Transcription remains editable and requires Send; this is not a full-duplex call.

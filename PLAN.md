# Margaret - first-draft delivery plan

The student is the user. Margaret is the fictional resident played by AI. Respecting her refusal is a valid outcome. Recruiter deadline: 28 December 2026.

## Implemented

- [x] Node.js API and React/TypeScript responsive practice room
- [x] Fixed character prompt, server-owned session history, 30 turns and 30-minute expiry
- [x] Respectful and forceful approaches, consent boundaries, apology/repair and name recall
- [x] Distress interruption, explicit out-of-character handoff, manual pause that preempts inference
- [x] AssemblyAI recording/transcription adapter and editable transcript workflow
- [x] AssemblyAI Gateway / Nemotron Nano 9B v2; optional direct NVIDIA adapter
- [x] AssemblyAI speech adapter, replay/stop, limited session audio cache
- [x] Transparent offline text walkthrough
- [x] Evidence-linked reflection on communication, consent and dignity
- [x] Loading/error/empty states, keyboard controls, reduced motion and responsive styles
- [x] Scenario/API/provider-contract tests and build validation
- [x] Desktop browser walkthrough of conversation, refusal, trainer support and reflection
- [x] One-page PDF note, Markdown source and reproducible note generator
- [x] Three-minute demo script, README, environment template, Dockerfile and CI workflow

## Before recruiter submission

- [ ] Configure the user's AssemblyAI key and confirm STT, Gateway/Nemotron and TTS access
- [ ] Audition the synthetic catalogue voice and confirm a suitable Margaret performance
- [ ] Run real microphone -> transcription -> model -> speech sessions, recording latency and usage
- [ ] Check mobile rendering and microphone behaviour on a physical phone
- [ ] Record the actual three-minute live voice demo (script supplied)
- [ ] Connect 21st.dev MCP if the user wants its authenticated UI tools added
- [ ] Obtain educator review of scenario and feedback, then the user's visual review

## Design record

Hallmark's Dose direction informed the warm neutral surfaces, restrained teal controls, self-hosted Instrument Sans/Schibsted Grotesk and conversation-first app layout. No premium 21st component or authenticated MCP call is claimed. The initial page was tightened after desktop review to put the primary action earlier. Local backend/source tests and provider mocks do not prove live service behaviour. See docs/VERIFICATION.md for the current evidence and limits.

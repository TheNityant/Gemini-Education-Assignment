# Margaret - first-draft delivery plan

The student is the user. Margaret is the fictional resident played by AI. Respecting her refusal is a valid outcome. Recruiter deadline: 28 December 2026.

## Implemented

- [x] Node.js API and React/TypeScript responsive practice room
- [x] Fixed character prompt, server-owned session history, 30 turns and 30-minute expiry
- [x] Supabase Postgres continuity and cross-instance leases on Vercel; local SQLite fallback
- [x] Appended recording segments, recoverable drafts, explicit character limits and provider diagnostics
- [x] Respectful and forceful approaches, consent boundaries, apology/repair and name recall
- [x] Distress interruption, explicit out-of-character handoff, manual pause that preempts inference
- [x] AssemblyAI recording/transcription adapter and editable transcript workflow
- [x] Nebius Token Factory / Nemotron 3.5 Lightning; separate AssemblyAI speech services
- [x] AssemblyAI speech adapter, replay/stop, limited session audio cache
- [x] Transparent offline text walkthrough
- [x] Evidence-linked reflection on communication, consent and dignity
- [x] Loading/error/empty states, keyboard controls, reduced motion and responsive styles
- [x] Scenario/API/provider-contract tests and build validation
- [x] Original-theme desktop walkthrough of conversation, refusal, trainer support and reflection
- [x] Graphite voice console / paper transcript redesign, source-linked feedback and free resource research
- [ ] Rendered walkthrough of the redesigned interface (managed browser access blocked)
- [x] One-page PDF note, Markdown source and reproducible note generator
- [x] Three-minute demo script, README, environment template, Dockerfile and CI workflow
- [x] Single Vercel API function, Supabase schema/migration and setup guide
- [ ] Configure private Supabase/Vercel environment and verify the deployed voice path

## Before recruiter submission

- [x] Applicant configured Nebius and AssemblyAI and reports live website working
- [ ] Audition the synthetic catalogue voice and confirm a suitable Margaret performance
- [ ] Run real microphone -> transcription -> model -> speech sessions, recording latency and usage
- [ ] Check mobile rendering and microphone behaviour on a physical phone
- [ ] Record the actual three-minute live voice demo (script supplied)
- [ ] Connect 21st.dev MCP if the user wants its authenticated UI tools added
- [ ] Obtain educator review of scenario and feedback, then the user's visual review

## Design record

The first draft used a cream/teal theme. Following user feedback and employer research, the implemented redesign uses a graphite voice console, paper transcript, self-hosted Hedvig Letters Serif/Instrument Sans, collapsible resident brief and source-linked reflection. No premium component or authenticated 21st.dev MCP call was used. Rendered review of this new theme remains pending because browser access was blocked. Local backend/source tests and provider mocks do not prove live service behaviour. See docs/VERIFICATION.md for the current evidence and limits.

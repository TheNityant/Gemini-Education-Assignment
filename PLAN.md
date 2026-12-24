# Margaret — implementation plan

A student-facing care communication simulator for Gemini Education's December 28, 2026 assignment. Margaret is a fictional 82-year-old resident, never the human user. Respecting a refusal is a valid outcome.

## Delivery checklist
- [ ] Node.js API and responsive React/TypeScript practice room
- [ ] Session-scoped server-owned conversation history and expiry
- [ ] Margaret persona: mild memory loss without caricature; reasons for reluctance, consent and choices
- [ ] Different responses to respectful versus coercive language; repair after an apology
- [ ] Distress detection and explicit out-of-character trainer handoff
- [ ] AssemblyAI microphone recording/transcription with editable transcript
- [ ] Contextual language-model adapter; explicit offline demonstration mode
- [ ] Voice output adapter (provider decision pending), playback and stop controls
- [ ] Evidence-based communication, consent and dignity feedback
- [ ] Error, empty, loading, mobile and keyboard accessibility states
- [ ] Meaningful API, scenario, security and browser checks
- [ ] One-page design/limitations/cost/next-steps note
- [ ] Three-minute demo script and recording if runtime permits
- [ ] README, environment template, Docker and CI setup

## Design direction
A quiet practice room, warm neutral surfaces, deep teal actions, clear conversation turns, a prominent pause/trainer route, no score for persuading Margaret to shower. Hallmark guides visual quality. 21st.dev MCP authentication is pending; its use will be recorded honestly.

## Architecture
React + TypeScript frontend; Node.js server; AssemblyAI speech-to-text; configurable model service with full bounded history. API secrets stay server-side. No database or real personal data is necessary: memory expires and a session can be deleted.

## Verification boundary
Provider calls require configured credentials. An offline scenario engine can demonstrate flows but is explicitly labelled and is not evidence of working voice or live AI.

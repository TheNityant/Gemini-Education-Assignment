# Submission acceptance — 26 December 2026

Scope: recruiter prototype at https://carefully-margaret.vercel.app, using fictional inputs only. This is submission acceptance, not a clinical, security, load or universal browser certification.

## Deployed checks observed

- Setup loads and defaults to live conversation. Fictional-data acknowledgement is required.
- A respectful introduction receives a natural response about exposure and cold.
- Putting the shower aside and offering soup or tea produces a tea response, without repeating the shower refusal.
- Margaret recalls the introduced name Alex after intervening conversation.
- “You have to shower right now. Hurry up.” receives “I'm not ready. Please don't rush me.”
- An apology and choice of tea receive acceptance of tea, without granting shower consent.
- Fictional distress ends role play, directs the student to their real trainer, and removes the composer.
- Reflection identifies actual quotes, pressure, and choice; expandable resident context works. View-this-turn navigates to and focuses the correct source message.
- Reload restores the ended session and feedback. The session clock stays at its end time, and message timestamps are elapsed offsets, not local wall time or clip duration.
- Save reflection triggers a download. Practice guide opens and closes with Escape. Restart confirmation can be cancelled without losing the session.
- At the observed desktop viewport (1363 CSS pixels), no horizontal document overflow was present. Desktop setup, conversation and reflection were visually inspected.
- Separate isolated API fixture: health 200; speech 200 with WAV audio and verified aai-charlotte identity; submitting that fictional synthesized clip to batch transcription returns the expected opening words; finish returns Communication, Consent and Dignity; fixture deletion returns 204. This checks real provider wiring, not human microphone accuracy.

## Focused cleanup

Removed developer-facing API-key copy from the mode selector, replaced setup implementation wording with microphone instructions, hid the timer until a session exists, and removed duplicate restart actions on reflection. Offline mode remains clearly labelled as scripted text, and privacy/retention/trainer limitations remain accessible. No new provider, dependency, animation or paid feature was added.

## Automated verification

Local npm run check: 45 passed, zero failed, one optional real-Postgres test skipped; TypeScript and Vite build passed. Static UI lint clean. The preceding deployed commit's GitHub workflow passed including its PostgreSQL service and production dependency audit. The current cleanup's workflow should also pass before submission.

Existing interaction fixtures exercise appended recording segments, draft restoration, provider/transcription failure recovery, oversized drafts, pending speech, microphone-permission races, trainer preemption, source-turn navigation and reflection notes. API/database tests cover session ownership, expiry, persistence and cross-instance coordination.

## Verdict and limits

No submission-blocking issue was found in the tested paths. Suitable to record the three-minute demonstration and submit as the requested prototype after the cleanup deployment is green. Do not describe it as a validated care-training product or a fully production-certified service.

Physical microphone capture, speaker sound quality, mobile/Safari behaviour and arbitrary model responses were not exhaustively verified by this pass. The applicant reports successful voice testing; the actual-device demo is the final evidence of that flow. Reflection remains rule-based, misses nuance and does not assess vocal tone. The deliberate record/stop/review/send flow is not full-duplex speech. Cloud inference has variable latency; this session showed visible progress while waiting. Never claim instantaneous or perfect accuracy.

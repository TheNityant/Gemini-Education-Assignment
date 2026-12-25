# Verification record - 25 December 2026

## Current result

- `npm run check` with a disposable TEST_DATABASE_URL: **41 tests passed, zero skipped**, TypeScript passed, Vite production build passed.
- Static UI lint: **0 FAIL, 0 REFLEX, 0 WARN** across App.tsx/styles.css. This is a source check, not a rendered accessibility audit.
- The applicant reports the live website now works with Nebius Token Factory and AssemblyAI. No real key is available in this workspace, so this is user-reported acceptance, not an independent provider audition or measured latency result.
- The current one-page design note reflects the selected Nebius Lightning model and separate AssemblyAI speech services. Regenerated with `scripts/build-note.py`, confirmed one A4 page with `pdfinfo`, rendered with Poppler and visually inspected.
- No dependency was added for this redesign. The preceding production-dependency audit reported zero vulnerabilities; it is not a guarantee about future advisories.

## What the tests establish

The actual React DOM composer test uses jsdom and simulated MediaRecorder/HTTP responses. It verifies two appended recordings after typed text, preserving drafts after failures and remounts, over-limit preservation, sending while speech loads, restore retry, late playback and microphone callbacks after pause, transcription focus after re-enabling the draft, and reflection evidence navigation back to a highlighted/focused source turn. It does not capture or render real audio/video.

API/provider tests cover ordered server-owned history, session isolation, cross-origin rejection, immutable history, expiry, turn limits, contextual food-pressure routing, explicit distress, manual preemptive trainer pause, provider failure/retry, redacted diagnostics, speech message ownership, STT upload/poll/delete and TTS content type. Token Factory tests preserve the working endpoint, key/Bearer authentication, exact model ID, strict JSON schema and final-answer handling. A combined synthetic voice-path test connects STT/model/TTS contracts without calling paid services.

SQLite integration verifies session/feedback continuity across API restarts, hashed cookie tokens, deletion, expiry and exclusion of audio/locks. A real Vite proxy test verifies browser-origin handling. Diagnostic tests distinguish stale backend/configuration, access failure and unusable output without exposing keys or generated reasoning.

## Design review

A fresh source review found four issues: light focus outlines on paper surfaces, trainer pause placed after the transcript on mobile, draft focus attempted while disabled, and small touch targets. These were corrected with paper-compatible focus colour, a pause button beside composer status, post-transcription focus timing and 44px targets. Interaction tests cover the focus and pause paths. Source inspection supports these corrections; no rendered recapture is claimed.

The interface is now a graphite recording console beside a paper transcript, with a collapsible case brief and evidence-linked reflection. Loading/recording indicators follow actual state. No fake waveform, new paid component or authenticated 21st.dev resource is used.

## Still requires acceptance

1. Rendered desktop, 375/390px mobile, tablet, keyboard-only, screen-reader and reduced-motion walkthrough of this redesign. The managed browser previously denied local preview access; no alternate route was used to bypass the gate. The applicant has not deployed a preview URL yet. Historical browser checks of the original cream/teal version do not certify this layout.
2. Physical microphone permission/denial, silent recording, append/edit/send, spoken replay/stop and voice suitability in the actual account. Follow `VOICE_DELIVERY.md` for respectful/pressure/apology/topic-change/support listening cases. Wording tests do not prove emotional vocal realism.
3. Measure end-to-end latency and actual bill/usage. The note's approximately $0.034 example is an assumption-based estimate, not an observed session bill.
4. Record the actual three-minute live demo. `DEMO_SCRIPT.md` is a plan, not a video artifact.
5. Review scenario/rubric with a care educator before treating feedback as an assessment. Docker is supplied; a Docker build is not claimed. CI status must be checked against the published commit.

## Resolved historical blockers

The original frontend-origin rejection was fixed by preserving Host through the Vite proxy. Lost recordings were fixed by appending segments to a recoverable tab draft. Session continuity was added with cookie-owned SQLite persistence. AssemblyAI Gateway model-access errors were resolved by configuring the applicant's actual Nebius provider. Lightning output failures were fixed with structured output, disabled thinking and validated final-answer handling. Provider diagnostics remain in the repo for future failures. These historical blockers should not be interpreted as current failures after the applicant's successful test.

## Single-project Vercel + Supabase migration

The migration adds a Node function entry, same-origin routing, private Postgres schema, a verified-TLS pool with Vercel lifecycle cleanup, async session operations and database-coordinated expiring leases. Local SQLite remains available when DATABASE_URL is absent; Vercel requires Postgres. Audio request/response caps are 4 MiB.

A real local PostgreSQL 18.7 fixture was started for the integration run, without a cloud key. **41 tests passed, zero skipped**, followed by TypeScript and Vite production build. PostgreSQL tests exercise independent API instances, persisted state, token hashes, private payloads, concurrent-turn conflicts, failure rollback, trainer-pause and deletion races, orphan recovery, concurrent speech/history usage updates, expiry, feedback and shared rate counters. Handler tests cover rewritten paths, JSON, cookies, raw audio and safe configuration failures. CI now provisions PostgreSQL 17 for the same test suite. The production dependency audit reports zero vulnerabilities.

These results establish local SQL/HTTP behaviour, not a successful hosted deployment. Supabase schema/credentials, Vercel NODEJS_HELPERS=0 and exact origin, Fluid Compute, platform routing, verified TLS and physical voice acceptance must still be configured and checked. The applicant's earlier live success predates this cloud storage migration. See VERCEL_SUPABASE.md for the concrete steps.


## Microphone preview and optional streaming captions

Local check: 44 tests passed, optional real-Postgres integration skipped, TypeScript and Vite production build passed. Added browser-audio fixtures test partial replacement, final transcript assembly, RMS levels, fallback and cleanup; API tests cover cookie/origin/active-session guards, bounded token attempts and short-lived streaming-only tokens. CI provisions real Postgres for the unchanged storage acceptance tests. Physical microphone and real streaming-account acceptance remain pending.

A deployed fictional spot-check exercised six turns across two isolated sessions, with name recall, a food topic, coercion, apology and deterministic distress handoff. No TTS was synthesized. Results and limitations are recorded in LIVE_EVALUATION.md; the spot-check predates this new streaming deployment. It is not a general accuracy score or a clinical validation.

## Removal of live-caption experiment

At the applicant's request, removed the live-caption checkbox, streaming-credit label, expandable preview and volume bar, plus the PCM worklet, client audio graph and token-minting API. Batch recording/transcription, appended drafts, retry recovery, trainer pause and Charlotte playback at 0.9 speed remain. Local check: 42 passed, one optional Postgres integration skipped; TypeScript/build and static UI lint passed. The one-page note was regenerated and inspected. Previous streaming checks are historical evidence, not current functionality claims.

## Evidence-led reflection

Reflection now explains selected exact student quotes, optionally exposes the immediately preceding resident turn, distinguishes pressure from polite choice wording within the same message, and notes a later apology without erasing pressure. It offers clearly labelled practice phrases and retains source-turn navigation and editable personal notes. Explicit distress turns are excluded from the wording rubric. This remains a deterministic wording aid, not a semantic or vocal-tone evaluator; no model calls or extra credits are used. Existing stored reflections keep their original data until a fresh session is finished. Local verification: 45 tests passed, one optional Postgres integration skipped; TypeScript, Vite build and static UI lint passed. New regressions cover mixed pressure/politeness, sequential apology, exact context evidence, distress exclusion, empty sessions and bounded evidence.

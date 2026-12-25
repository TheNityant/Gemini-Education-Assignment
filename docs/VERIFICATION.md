# Verification record - 25 December 2026

## Passed locally

- `npm run check`: **32 tests passed** (latest review; earlier pass counts below are historical), TypeScript check passed, Vite production build passed.
- `npm audit --omit=dev --audit-level=high`: **0 vulnerabilities** in the checked dependency tree.
- Scenario/API tests cover distinct sessions, immutable client history, bounded turns, cookie flags, cross-origin rejection, invalid input, provider failure/retry, explicit distress, refusal under pressure, apology/repair, name recall, quoted feedback evidence, expiry, manual support and preempting a pending model reply.
- Provider-contract tests use mocked HTTP responses to check the Gateway/NVIDIA request shape, full history, output validation, STT binary upload/poll/delete, silent-audio cleanup, TTS WAV contract and redacted credential errors. These do not call a paid provider or synthesise speech.
- **Historical, original cream/teal theme only:** managed desktop browser walkthrough exercised start, transcript entry/send, forceful refusal, distress handoff and reflection. It visibly confirmed the support message and evidence from the submitted student turns. Findings corrected: case-sensitive name lookup, an introduction incorrectly entering the recall branch, blocked trainer pause, late response restoration, completed-session timing, and page scroll caused by transcript updates.
- `docs/DESIGN_NOTE.pdf`: generated from source, confirmed one A4 page with `pdfinfo`, rendered with Poppler and visually inspected for clipping and legibility.
- Redesigned frontend static lint: **0 FAIL, 0 REFLEX, 0 WARN**. This is a source check, not rendered accessibility verification. An earlier optional render-tier attempt lacked Puppeteer; no rendered lint pass is claimed.
- The design note was regenerated after the visual redesign, remained one A4 page and was rendered/visually inspected.

## Not yet verified

- The managed browser security gate denied access to the local preview for the redesigned theme. No workaround was attempted. Setup, conversation, support, reflection, narrow-screen layout and keyboard walkthroughs of the **new** interface remain pending. The original-theme browser checks above do not certify the new layout.

- No AssemblyAI or NVIDIA credential was supplied in this workspace. Live voice input, STT/Gateway/TTS account access, synthetic voice suitability, provider latency and actual billed session cost remain unverified.
- The final three-minute narrated/live voice video is not recorded. `docs/DEMO_SCRIPT.md` supplies the timed recording plan.
- Mobile CSS is implemented; physical-phone microphone behaviour, mobile browser support and narrow-screen rendered review remain pending.
- Docker configuration and CI are supplied. A Docker build is not claimed. The original implementation CI passed; any newer redesign CI result must be checked on its commit.
- 21st.dev authentication is pending. No authenticated 21st.dev design tool was used.

## Real-key acceptance checklist

1. Copy `.env.example` to `.env`, configure `ASSEMBLYAI_API_KEY`, select the model and audition `ASSEMBLYAI_VOICE_ID`. Restart the server.
2. Use a private HTTPS preview or localhost and select live practice. Test mic permission granted/denied, silent audio, transcript editing, spoken reply/replay/stop, and text fallback.
3. Test an introduction and later recall; warm/privacy choices without assumed consent; forceful language; apology; accepting refusal; and two different sessions with different fictional names.
4. Test personal distress and manually pause during inference and transcription. Confirm no late reply reopens the role play and no trainer notification is claimed.
5. Complete a session and check every feedback quote against the transcript. Read actual provider usage, verify rate assumptions and update the note if needed.
6. Check 375px/390px mobile, tablet, desktop, keyboard-only use and reduced motion. Record the final demo after these checks.

## Local-origin regression fix

The shorthand Vite proxy enabled Host rewriting, so a browser Origin on the frontend port did not match the backend's derived expected origin. The proxy now explicitly uses `changeOrigin: false`. A regression test starts a real Vite proxy and API, sends browser-style Origin headers, completes a scripted session/turn/finish, and confirms an unrelated Origin still receives 403. This test makes no provider calls. Current suite: 22 tests; the live-provider and rendered-review limitations above still apply.


## Draft, context, diagnostics and durable-session regression pass

Added an actual React DOM integration test (jsdom; simulated MediaRecorder and HTTP responses). It exercises typed text plus two appended recordings, a failed transcription, same-session draft restoration after remount, failed-send preservation, successful retry, sending/recording while speech is pending, and an over-limit draft without truncation. This is not a physical-microphone or rendered-browser check.

A SQLite/API integration test closes and reopens the server/store and verifies retained dialogue/feedback, cookie isolation, reset deletion, expiry, hashed token storage and exclusion of audio/locks. Live food-pressure routing is tested with a mock model; food/tea examples are also checked in the offline engine. These verify code paths, not the live model's conversational quality. Provider HTTP-error tests verify stage/status/reference diagnostics without leaking response bodies or keys. Final run: **27 tests passed**, TypeScript and Vite production build passed; static UI lint 0 failures/reflexes/warnings. The regenerated design note is one A4 page, rendered and visually inspected.

The exact cause of the user's earlier generic provider error remains unconfirmed without a new status/reference or real account access. No live-call success is inferred from the mocked checks.

## Provider HTTP 400 follow-up

A user supplied a real Gateway 400 log classified as request_failed. Its cause is not established by that status. The error parser now recognises text and nested JSON validation errors, records UUID provider request IDs and known parameter names, and retains fixed-category-only logging. A new local diagnostic command uses the same application request builder with fixed fictional inputs; a minimal control request runs only after 400/422. Mocked tests check the comparison, key redaction, reply format reporting and no unnecessary extra calls. Gateway-native input_tokens/output_tokens usage fields are also handled. These checks are not a successful real-account acceptance run.

Diagnostic follow-up validation: 31 tests passed; TypeScript and production build passed. Live HTTP 400 cause remains pending the local diagnostic result.


## Requirement and frontend recovery review

Fixed initial restore handling: only an expired/missing-session 401 is treated as a fresh start. A server/network failure displays Retry connection and preserves the tab’s draft. Extended the actual React DOM test to exercise that recovery, stopping while play() is pending, and microphone permission granted or denied after a trainer pause. Late callbacks cannot restart voice state or overwrite the support screen.

Added a combined voice-turn API test using the real adapters with simulated upstream HTTP responses. It covers raw recording upload, STT polling/deletion, confirmed transcript submission, full model history, speech bytes/cache, trainer bypass, spoken support and evidence-linked final feedback. Its RIFF fixture is a contract byte marker, not a generated/playable voice; this is not real STT/TTS acceptance.

Latest observed remote CI for e0513296d6ae86ebdcd42438b653caff9d56bdb3 completed successfully. The user’s subsequent real request was classified access_not_enabled for model. AssemblyAI’s official support documentation says free-tier accounts do not have LLM Gateway access. Whether that account is free-tier or has a narrower model restriction still needs confirmation; no paid billing was enabled. Existing NVIDIA configuration is documented as an alternative, requiring the user’s local account/key. Rendered redesign/mobile and physical microphone/voice acceptance remain pending.

Requirement-review final run: 32 tests passed, production build and static UI lint passed (0 failures/reflexes/warnings). No real provider or rendered-browser acceptance is claimed.


## Token Factory provider correction

The user clarified that their Nemotron key belongs to Nebius Token Factory. Previous assemblyai/nvidia settings target different providers and cannot use that entitlement. Added explicit nebius/tokenfactory selection, separate Nebius key, official HTTPS base URL/regional override, exact configurable model ID, Bearer authentication and shared auth for the diagnostic. Unknown provider names fail instead of silently using AssemblyAI. The API/model catalogue command and environment guide identify the selected host without printing credentials. Provider contract tests verify Nebius URL, key separation, Bearer auth, exact model/case and regional override. No live account/key is available here; real acceptance remains pending the user's configuration.

## Lightning 3.5 output compatibility

The user supplied the exact Nebius catalogue ID nvidia/Nemotron-3_5-Lightning and a screenshot of an unusable-reply error. This establishes a changed failure stage, but not its exact output category. NVIDIA documents thinking-on by default and the chat_template_kwargs enable_thinking switch. The Nebius Nemotron request now disables thinking explicitly, requests a simple supported JSON schema and allows 1,024 completion tokens. The character prompt now uses a valid JSON example rather than pseudo-JSON enum alternatives.

Application and diagnostics share one output inspector. Regression cases cover clean/fenced final JSON, text-part content, completed leading reasoning blocks being discarded, rejection of unclosed/mixed reasoning, token-limit output, unknown schema fields and reasoning-only content. No reasoning or raw generated content is logged or included in diagnostic failures. The exact live result remains pending a real-key retry; fixtures do not prove provider acceptance. The earlier one-page note's Gateway/Nano pricing assumptions must be updated for the final selected Nebius model before submission.

Lightning compatibility validation: 35 tests passed, TypeScript and production build passed. Real-key diagnostics remain pending.


## Standalone diagnostic versus running application

The user reports HTTP 200 from the standalone check while the earlier banner remains visible; complete live format/failure metadata is not yet supplied. No root cause is asserted from that report alone. The backend now reports replyAdapterVersion, and diagnose:app compares it before creating a test session. Its regression tests exercise successful and failed model turns through a real local API, preserve an unrelated browser cookie/session, remove only the diagnostic session, omit generated text/keys/cookies, and detect an old backend without an inference call. This does not replace a real-key or browser test. The previous Lightning commit's GitHub CI completed successfully.

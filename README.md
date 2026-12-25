# Carefully — a conversation with Margaret

A student-facing care communication training prototype for Gemini Education. The **student is the human user**; **Margaret is the fictional AI resident**. Respecting a refusal is a valid outcome.

## Run locally

Requires Node.js 24.x.

```sh
npm ci
cp .env.example .env
npm run dev
```

Open http://localhost:3000. The Vite frontend proxies `/api` to the Node API on port 3001. No credentials are needed for the explicitly labelled **offline text walkthrough**.

The selected reply provider is **Nebius Token Factory**, with AssemblyAI for transcription and speech output. These are separate services with separate keys. Configure:

```dotenv
LLM_PROVIDER=nebius
NEBIUS_API_KEY=YOUR_TOKEN_FACTORY_KEY
NEBIUS_BASE_URL=https://api.tokenfactory.nebius.com/v1
NEBIUS_MODEL=EXACT_MODEL_ID_FROM_TOKEN_FACTORY
```

Keep your actual `ASSEMBLYAI_API_KEY` for STT/TTS. Do not paste a Token Factory key into `ASSEMBLYAI_API_KEY` or `NVIDIA_API_KEY`. “NVIDIA Nemotron” is the model family; it does not identify the API provider serving it. Token Factory uses Bearer authentication and its own model IDs. `NEBIUS_MODEL` overrides an old `LLM_MODEL` setting.

If the standalone diagnostic succeeds but the website fails, keep the app running and use `npm run diagnose:app` in a second terminal to compare the running backend and test an isolated fictional API session. It may make one billed model call; it does not touch your browser conversation.

Run `npm run models:llm` to list Nemotron IDs from your selected provider's catalogue, then `npm run diagnose:llm` to test fixed fictional inputs. Listing a model does not prove inference access or credits. Your model/voice access and real voice suitability still require acceptance. Never put keys in a `VITE_` variable or commit `.env`.

NVIDIA's own API and AssemblyAI Gateway remain explicit alternatives; they are not interchangeable with Token Factory. AssemblyAI's transcription free tier does not include Gateway. See [Token Factory setup](docs/LOCAL_SETUP_WINDOWS.md#nebius-token-factory-routing-fix).

## Use the prototype

1. Start a session using fictional information only.
2. The microphone level indicator reflects actual input. Click **Show transcript** while recording to expand the preview. Enable **Live captions** before recording for streaming words (uses streaming credits); it is off by default. See [live captions and limits](docs/LIVE_CAPTIONS.md). Record a segment (up to 45 seconds), stop, review/edit, and record more to append to the same draft. Send when ready (up to 6,000 characters). Typing is always available. Headphones avoid speaker feedback.
3. Listen to Margaret, stop/replay when needed, then reply. The server carries the full session history on every model turn; the browser cannot submit fabricated history.
4. Try patient and forceful approaches. Margaret can decline. An apology can repair trust without obligating agreement.
5. Use **Pause & seek trainer** anytime, or express personal distress. The simulation steps out of character and directs you to a real trainer. It cannot contact them.
6. Finish and review communication, consent and dignity. Use **View this turn** to revisit the exact words behind feedback. Add one phrase you would try next time; it is included in Save reflection and stays on this page only. Save the reflection or clear the session.

Microphone capture requires HTTPS or localhost and browser permission. Supported MediaRecorder types are selected at runtime. Denied microphone access, silent audio, service failures and expired sessions have recoverable UI states. No browser speech service is used as an undisclosed fallback.

The interface pairs a graphite voice console with a paper-style transcript and collapsible resident brief. Spoken-language instructions guide natural delivery; exact vocal emotions are not controlled. See [voice scope and listening checks](docs/VOICE_DELIVERY.md) and [requirement review](docs/ASSIGNMENT_ACCEPTANCE.md).

## Deploy frontend and backend together on Vercel

Use the existing Vercel project with Supabase Postgres. Apply [database/schema.sql](database/schema.sql), add DATABASE_URL and the existing provider secrets to Vercel, set NODEJS_HELPERS=0, and redeploy. The root [vercel.json](vercel.json) routes `/api/...` to one Node function while Vercel serves `dist`. No separate backend project, Render service or Railway account is required.

Follow [the exact Supabase/Vercel setup](docs/VERCEL_SUPABASE.md), including the transaction pooler, production origin, verified TLS and health check. Do not put database/provider credentials in VITE_ variables. A free Supabase project is usable within its quotas, but may pause after inactivity. Actual cloud acceptance still needs your private configuration.

## Build, verify, serve

```sh
npm run check
npm run build
npm start
```

The built frontend and API are served together at http://localhost:3001. `PORT` controls the server; `--host` and `--port` CLI flags are also supported. `npm run dev` uses `PORT` for Vite, with the API fixed at 3001, so use a different frontend port or leave the `.env` example unchanged for the backend child process.

For deployment, put the Node service behind HTTPS and set `NODE_ENV=production`, `APP_ORIGIN` to the exact public origin, and `TRUST_PROXY=1` only when behind exactly one trusted reverse proxy. Production cookies are secure. A plain HTTP Docker run will not support production sessions; terminate TLS at your reverse proxy. The Dockerfile builds the frontend and runs the API as a non-root user.

```sh
docker build -t carefully .
docker run --env-file .env -e APP_ORIGIN=https://your-host.example -p 3001:3001 carefully
```

The health check assumes port 3001; adapt it if changing the container's port. No public deployment is performed automatically. Do not expose a paid, unauthenticated demo broadly: per-IP limits are present, but global budgets and evaluator access control are next steps.

## Architecture

```mermaid
flowchart TD
  UI["Student: React practice room"] -->|"Recording"| API["Node.js session API"]
  API --> STT["AssemblyAI transcription"]
  STT -->|"Editable transcript"| UI
  UI -->|"Confirmed text"| API
  API --> Guard["Distress and coercion checks"]
  Guard --> Model["Nemotron with bounded history"]
  Guard --> Trainer["Out-of-character trainer pause"]
  Model --> API
  API --> TTS["AssemblyAI speech output"]
  TTS --> UI
```

- `server/scenario.js`: persona, transparent offline engine, distress/coercion checks, evidence-linked formative rubric
- `server/providers.js`: AssemblyAI STT/TTS and Nebius/Gateway/NVIDIA adapters, timeouts, validation, transcript cleanup
- `server/session-store.js`: local SQLite fallback
- `server/postgres-store.js`, `session-repository.js`: shared SQL sessions, atomic mutations and expiring cross-instance leases
- `api/index.js`, `server/vercel-handler.js`: single-function Vercel API routing
- `database/schema.sql`: private session and shared rate-limit schema
- `server/app.js`: session ownership, expiry, limits, input validation, trainer preemption and API routes
- `src/App.tsx`: voice lifecycle, transcript review, conversation, support, reflection and reset
- `src/styles.css`, `tokens.css`: responsive, self-hosted typography and Hallmark-informed design
- `test/`: scenario, API and provider-contract regression tests; CI runs tests and the production build

## Session resume and deployment storage

Opening the app again in the same browser within 30 minutes restores its cookie-owned session. A resume notice offers **Start fresh**; clearing deletes the active record and cookie. Separate browsers have separate sessions. Clearing cookies, using private browsing or changing device does not restore history. Expiry is measured from session creation, not extended on every visit. No IP address is used to identify the conversation; IPs are used only by the rate limiter.

When DATABASE_URL is configured, the runtime uses Postgres with shared leases and rate limits. On Vercel it refuses to fall back to SQLite. Without DATABASE_URL, local development creates SQLite automatically. Mount `SESSION_DB_PATH` on a persistent, writable volume when deploying; a container's ephemeral filesystem will not preserve history across replacement/redeploy. Run **one Node replica** with this adapter because turn locks/audio caches are process-local. The Supabase adapter supplies the shared store and distributed coordination for serverless deployment. Backups and hosting controls require separate retention/access policies. This is anonymous session continuity, not authenticated identity or cross-device accounts.

For Docker with persistent storage, use a named volume mounted at `/app/data` and keep `SESSION_DB_PATH=/app/data/sessions.sqlite`. The image creates that directory for its non-root user. Do not commit database files. Before sharing a publicly reachable paid demo, add evaluator access control and a global usage budget; session persistence does not prevent unauthorised API spending.

## API

| Route | Purpose |
| --- | --- |
| `GET /api/config` | Public capability flags; never keys |
| `POST /api/session` | Start demo/live; HttpOnly session cookie |
| `GET /api/session` / `DELETE /api/session` | Restore / clear |
| `POST /api/turn` | Confirmed text; server owns history |
| `POST /api/transcribe` | Raw recorded audio, maximum 6 MB |
| `POST /api/speech` | Speak only an existing server-owned reply ID |
| `POST /api/pause` | Immediate trainer handoff, including during inference |
| `POST /api/finish` | End role play and produce feedback |
| `GET /api/health` | Health probe |

## Data, safety and limitations

Only fictional data belongs here. No account is needed. A private HttpOnly cookie identifies this browser session; Supabase Postgres (cloud) or SQLite (local) stores fictional conversation, feedback and aggregate usage. Sessions expire after 30 minutes and are bounded to 30 turns; the runtime server persists them in `SESSION_DB_PATH` (default `./data/sessions.sqlite`). Two recent voice clips are cached in memory per session; audio and pending locks are not written to the database. An unsent draft is kept in sessionStorage in the same browser tab. Inbound audio is held transiently, then sent to AssemblyAI. Transcript deletion is attempted after success/error/timeout; provider policies and failed cleanup are separate from local reset. Expiry is pruned on API requests and once per minute by the runtime server. Clearing removes the active database row; filesystem snapshots, SQLite journals and provider copies have separate retention. Provider jobs already in flight may finish and incur charges after a pause/reset, but stale results cannot resume the role play.

Heuristics and an LLM cannot reliably recognise every distressed user or assess clinical competence. The manual pause is always available. Reflection quotes real student messages but uses simple wording rules; it has false positives and negatives, no validated score, and no analysis of vocal prosody. The visible affect is a simulated character state, not emotion recognition. The API has session isolation, origin checks, size limits, bounded memory and per-IP rate limiting; it is a prototype, not a production care system.

## Submission materials and status

- [One-page design note](docs/DESIGN_NOTE.pdf), with choices, limitations, estimated cost and next steps
- [Three-minute demo script](docs/DEMO_SCRIPT.md), to record after real-key validation
- [Verification record](docs/VERIFICATION.md), separating automated/mocked checks from live checks
- [Implementation plan](PLAN.md)
- [Windows setup and exact key location](docs/LOCAL_SETUP_WINDOWS.md)
- [Employer research and design rationale](docs/COMPANY_DESIGN_RESEARCH.md)
- [Free UI resource catalogue](docs/UI_RESOURCES.md)
- [Frontend redesign record](docs/FRONTEND_REDESIGN_PLAN.md)
- [Session persistence design and deployment boundary](docs/SESSION_DESIGN.md)
- [Recruiter requirement and bug-fix review](docs/ASSIGNMENT_ACCEPTANCE.md)

**Live provider acceptance and the final narrated voice demo need credentials and a suitable voice audition.** Offline behaviour and mocked adapter tests are not proof of a working live call. 21st.dev MCP is pending user authentication; this draft uses Hallmark and original implementation, not an authenticated 21st component. Typeface packages use their bundled open font licences; Lucide uses ISC. See [third-party notices](docs/THIRD_PARTY_NOTICES.md).

Official integration references checked 25 December 2026: [STT quickstart](https://www.assemblyai.com/docs/pre-recorded-audio/getting-started/transcribe-an-audio-file), [Gateway conversation API](https://www.assemblyai.com/docs/llm-gateway/chat-completions), [model catalogue](https://www.assemblyai.com/docs/llm-gateway/available-models), [TTS quickstart](https://www.assemblyai.com/docs/tts/getting-started/quickstart), [pricing](https://www.assemblyai.com/pricing).


## Margaret voice acceptance

The default is Charlotte (`aai-charlotte`), documented as an older female voice. Existing ASSEMBLYAI_VOICE_ID settings override it; update Vercel and local .env explicitly if they still use Mary. Run `npm run diagnose:voice` for three short, billable fictional TTS auditions and verify the returned identity. Listen before submission: an ID match does not prove perceived age or emotional realism. See [voice acceptance](docs/MARGARET_VOICE.md).

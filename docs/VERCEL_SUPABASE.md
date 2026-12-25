# One Vercel project + Supabase Postgres

The existing Vercel project hosts both the Vite frontend and a single Node.js API function. Supabase stores anonymous fictional sessions and cross-instance coordination. There is no separate backend project, Render deployment, Railway dependency, or browser-facing database key.

## 1. Create the database

1. Create a Supabase project. The Free plan can be used within its quotas; no paid add-on is required by this implementation. Keep the database password private.
2. Open SQL Editor and run the entire versioned [database/schema.sql](../database/schema.sql). It creates the private `carefully` schema, session/rate-limit tables and indexes. Do not expose this schema through the Data API. RLS is enabled and browser roles have no access.
3. Open the project's **Connect** panel. Select the shared **Transaction pooler**, normally port **6543**, and copy the PostgreSQL URI. Use the actual pooler host Supabase displays; do not invent its region or project reference. Replace the password placeholder and URL-encode special characters in the password.
4. This is the **database connection string**, not the Supabase project URL, anon key, service-role key or service-account ID. Paste it directly into Vercel's secret environment variable; do not send it in chat or commit it.

Supabase recommends its transaction pooler for serverless functions: https://supabase.com/docs/guides/database/connecting-to-postgres . Free projects may pause after low activity over a week; check the project before the recruiter's review: https://supabase.com/docs/guides/platform/free-project-pausing . Provider terms and quotas can change; this is not an unlimited-free hosting promise.

## 2. Configure the existing Vercel project

Keep the existing GitHub repository and project. `vercel.json` supplies routing/build settings.

| Setting | Value |
| --- | --- |
| Root Directory | Repository root, `./` |
| Framework | Vite |
| Node.js | 24.x |
| Install Command | `npm ci --include=dev` |
| Build Command | `npm run build` |
| Output Directory | `dist` |
| Fluid Compute | Enabled; API max duration is configured as 300 seconds |

Add these under **Settings → Environment Variables**, initially for **Production**:

| Name | Value |
| --- | --- |
| `DATABASE_URL` | The private Supabase transaction-pooler URI |
| `NODEJS_HELPERS` | `0` (Express must receive raw microphone bytes) |
| `LLM_PROVIDER` | `nebius` |
| `NEBIUS_API_KEY` | Your existing Token Factory secret |
| `NEBIUS_BASE_URL` | `https://api.tokenfactory.nebius.com/v1` |
| `NEBIUS_MODEL` | `nvidia/Nemotron-3_5-Lightning` |
| `ASSEMBLYAI_API_KEY` | Your existing, separate AssemblyAI secret |
| `ASSEMBLYAI_STT_MODEL` | `universal-2` |
| `ASSEMBLYAI_VOICE_ID` | `aai-charlotte` |
| `APP_ORIGIN` | Your exact production origin, e.g. `https://your-project.vercel.app`, no trailing slash |

Vercel sets `NODE_ENV=production` and its runtime flags. Do not copy local `PORT` or `SESSION_DB_PATH` into Vercel. Do not prefix secrets with `VITE_`. Configure Preview separately if needed: its origin must match that preview, or omit APP_ORIGIN there to use the request's same origin. Use a separate Supabase project for isolated preview data where available. Different deployment hosts do not share browser cookies.

The database driver requires verified TLS for remote connections. If Supabase reports a certificate-chain error, download the server root CA from its database settings and add the PEM text as `DATABASE_SSL_CA` (actual newlines or literal `\n` are supported), then redeploy. Do not disable certificate verification or set NODE_TLS_REJECT_UNAUTHORIZED=0.

Vercel documents disabling Node helpers with NODEJS_HELPERS=0: https://vercel.com/docs/functions/runtimes/node-js/advanced-node-configuration . Its pool lifecycle hook is used to close idle database connections before suspension: https://vercel.com/docs/functions/functions-api-reference/vercel-functions-package . The app uses pool size 2 and unnamed queries, with no session-level advisory locks or prepared statements.

## 3. Redeploy and accept

Push/pull the current migration commit, then redeploy the existing Vercel project after saving variables. Do not set `npm start` as a Vercel build command; `api/index.js` exports a request handler and never calls listen(). The static frontend keeps calling same-origin `/api/...`; no CORS workaround or external-backend URL is needed.

1. Visit `https://YOUR_DOMAIN/api/health`. Expect `{"ok":true,"storage":"postgres"}`. This checks that the session table can actually be queried, not only that a function started.
2. Visit `/api/config`. Confirm `llmProvider` is `nebius` and both availability flags are true. No keys or connection strings are returned. The flags indicate configuration, not provider entitlement.
3. Begin offline practice, send a fictional message, reload and verify continuity. Finish, inspect feedback and clear the session.
4. Run live microphone → transcript → reply → spoken audio. Try two appended segments, pressure, apology, food topic, manual trainer pause and actual distress wording. Verify late replies do not resume a paused exercise.
5. Check Vercel function logs if a route fails. A database failure is reported without SQL credentials. A 503 before API startup commonly means missing DATABASE_URL; SQL relation errors usually mean schema.sql was not applied to that database.

Vercel's default request and buffered response limit is 4.5 MB. The app caps recording uploads and returned audio at 4 MiB, shows a recoverable shorter-recording message, and retains the 45-second segment limit: https://vercel.com/docs/functions/limitations . Normal short replies remain unchanged. A rare oversized spoken reply falls back to its visible transcript.

## Storage, concurrency and retention

Cookie bearer tokens are hashed before database storage. Each row has a 30-minute absolute lifetime. Database row locks protect short read/modify/write transactions; expensive provider calls happen outside transactions. Expiring leases coordinate turns/transcription and speech across independent functions. Pause clears those leases immediately; a late reply, expired lease or deleted session cannot commit. Orphaned leases expire after three minutes so an interrupted function does not lock a session forever.

The private database contains fictional dialogue, feedback, aggregate usage and coordination metadata, not API keys or audio. Rate-limit buckets store a one-minute hash derived from the client address, never use the address to recover a conversation, and are shared across instances. Expired records are inaccessible immediately and physically pruned on later API traffic; there is no continuously running cleanup timer in Vercel. Backups and speech/model providers have separate retention. PostgreSQL has no cross-instance audio cache; replay after a reload/instance change may incur another TTS charge.

## Local development and verification

Local `npm run dev` keeps SQLite when DATABASE_URL is absent. Add DATABASE_URL privately to .env to test cloud storage locally. Run schema.sql in Supabase SQL Editor, or `npm run db:migrate` locally with DATABASE_URL set. Do not overwrite an existing .env. Existing local SQLite sessions are not automatically imported into Supabase; start a new fictional exercise after switching.

`npm run check` runs regression tests and builds. Postgres integration tests additionally require TEST_DATABASE_URL pointing to a **dedicated disposable test database**; the test resets fixture tables. CI provisions its own Postgres service. Never point TEST_DATABASE_URL at the recruiter's deployed database.

The code is locally tested, including real local Postgres and independent API instances. Actual Supabase credentials, Vercel function routing/headers and physical voice behaviour still need the deployed acceptance steps above. No cloud database/account or paid resource is created by these repository changes.

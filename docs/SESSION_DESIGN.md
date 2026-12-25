# Anonymous session continuity

## Ownership

A private HttpOnly, SameSite=Strict cookie contains a random 256-bit bearer token. Production adds Secure. The server stores only its SHA-256 hash; the cookie contains no transcript. A new browser/profile or cleared cookie creates a separate session. This is anonymous continuity, not authenticated or cross-device identity. No IP address is used to recover a conversation.

## Storage selection

| Environment | Storage and coordination |
| --- | --- |
| Vercel with DATABASE_URL | Supabase Postgres; short row-lock transactions, expiring distributed leases and shared rate limits |
| Local Node without DATABASE_URL | SQLite with a single-process repository adapter |
| Tests without a supplied store | Isolated in-memory Map |

Vercel fails closed if DATABASE_URL is missing; it never silently opens an ephemeral SQLite file. Supabase setup is in [VERCEL_SUPABASE.md](VERCEL_SUPABASE.md). SQLite hosting still requires a persistent disk and one process. Existing local sessions are not imported into a cloud database.

## Stored data and lifetime

Fictional dialogue, feedback, timestamps, status and aggregate provider usage persist for a 30-minute absolute session lifetime, without sliding extension. Postgres also stores coordination leases. API keys and audio are not stored in session rows. The private carefully schema is not exposed to browser roles; RLS is enabled. The server's database credential remains private.

Reload resumes the cookie-owned session and offers Start fresh. Reset deletes the row and cookie; a new session replaces the browser's old one. Expired records are immediately inaccessible and physically pruned on subsequent API traffic. Standalone Node also runs a minute cleanup timer; Vercel does not rely on a background process. Supabase backups, journals and speech/model providers have separate retention. Clearing the active row is not forensic erasure from backups.

Unsent drafts are separate tab-local sessionStorage, scoped by session creation/expiry. Recording segments append; failed sends and temporary restore failures preserve the draft. Finished, cleared or expired session handling removes the draft. Only invented details are permitted.

## Cross-instance coordination

Read/modify/write operations use SELECT FOR UPDATE inside short database transactions. No provider call or network wait holds a row lock or database connection. A turn/transcription lease reserves dialogue work before inference. The result commits only if the same unexpired lease still exists. Leases expire after three minutes if a function is interrupted. Speech leases are separate so voice preparation does not block the next turn; usage increments merge with the latest conversation.

Trainer pause bypasses the dialogue lease, switches status, builds feedback and invalidates all outstanding leases atomically. A late model/STT/speech result cannot overwrite that pause. Deletion or expiry likewise prevents a pending result from resurrecting a row. Failed provider calls release only their own lease and do not save an unsuccessful student turn.

Rate-limit counters are shared in Postgres: 80 requests per normalized client address per fixed minute. Only a minute-specific hash is stored, with expiry; this is not tied to conversation identity. Capacity is bounded to 500 active records, with transactional coordination for session creation. These bounds are not a global provider spend cap or an authenticated evaluator gate.

## Audio and evidence

Recordings and buffered spoken replies are capped at 4 MiB to fit the default Vercel payload limits. No audio bytes or pending promises enter Postgres. Local SQLite sessions retain a two-clip transient cache. A cloud replay on another request/instance can resynthesize; the cost note does not guarantee free replay.

The regression suite uses real local Postgres and two independent API stores to verify history/feedback continuity, cookie isolation, same-turn conflicts, provider failure recovery, pause/delete/orphan races, concurrent speech usage, expiry and shared rate limits. A separate handler test verifies rewritten API routing and raw audio bytes. Hosted Supabase connectivity, Vercel headers/runtime and actual microphone/audio acceptance remain deployment checks.

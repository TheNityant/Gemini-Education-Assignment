# Anonymous session continuity

## Requirement and choice

A recruiter should be able to refresh or reopen the same browser and continue a short fictional exercise without creating an account. This is session continuity, not user identification. No IP address is used to recover conversations. The cookie is a randomly generated 256-bit bearer token, HttpOnly and SameSite=Strict; production also sets Secure.

| Option | Continuity | Trade-off |
| --- | --- | --- |
| Cookie plus process memory (previous runtime) | Refresh/reopen within the 30-minute lifetime, while the same server process survives | A restart loses the server's conversation. A cookie alone does not contain the transcript. |
| Cookie plus SQLite (implemented runtime) | Same-browser continuity across backend restarts, with a persistent database file | Small and free; one Node process/replica, writable persistent disk required. No extra account, key or database service. |
| Shared Postgres/Redis plus distributed turn locks | Multi-replica/serverless continuity | More operational setup; appropriate if the prototype grows. Not implemented here. |
| Authenticated user accounts | Explicit identity and potentially cross-device history | More data, retention, reset and authentication responsibilities. Not needed for the anonymous assignment demo. |

Express's session documentation describes the same distinction between a session ID cookie and server-side data and warns against production memory stores: https://expressjs.com/en/resources/middleware/session/ . This project retains its existing small custom cookie/API design rather than adding express-session. Node's built-in SQLite API avoids a separate database dependency: https://nodejs.org/api/sqlite.html . Node 24 is the recommended runtime.

## Implemented behaviour

- The runtime creates `SESSION_DB_PATH` (default `./data/sessions.sqlite`). The test app factory defaults to an isolated in-memory Map unless a store is explicitly supplied.
- Only a hash of the bearer token is written to SQLite. Fictional messages, feedback, status, start/end timestamps and aggregate usage are saved after successful mutations. The database is not a store for API keys, recordings, voice bytes, pending promises or transient turn locks.
- Reload with the same cookie resumes the original session, with a notice and **Start fresh** control. Clear deletes its active row and cookie. Starting again replaces the previous browser session.
- The lifetime is 30 minutes from creation, without sliding extension; completed feedback has the same expiry. API requests and a once-per-minute runtime cleanup remove expired active rows. Expired cookies cannot restore the conversation.
- Unsent drafts live separately in sessionStorage, scoped to the same session and browser tab. Segments append without truncation; over-limit drafts remain editable and cannot be sent until shortened. An invalid/finished session clears the draft when the app next handles its state.
- A new browser/profile, private window, another device or cleared cookies starts separately. Anyone sharing a browser profile with its existing cookie could resume it; there is no authenticated recruiter identity.
- The initial update cannot migrate an old server's unsaved Map. Start a fresh session once after installing this persistence change.

## Deployment boundary

Mount the database directory on a persistent volume. An ephemeral container filesystem can survive a process restart yet disappear on redeployment; a volume is required for that latter case. Keep one Node replica because the turn locks and audio cache are process-local. Do not put this SQLite adapter on stateless function hosting or mount independent copies on several replicas and claim shared sessions.

The DB directory is created privately where supported and the database file uses owner-only permissions. Protect the host volume and backups. Clearing an active row is not a guarantee of forensic erasure from SQLite journals, snapshots or provider systems; those have separate retention controls. Only fictional data is permitted.

Session continuity does not authorise paid API usage. Per-IP limits already exist; a broadly public demo still needs evaluator access control and a global budget before sharing. No public deployment was performed in this change.

## Evidence

The SQLite/API regression test closes and reopens both server and store, then checks restored messages/feedback, cookie isolation, deletion after restart and expiry. It also checks hashed token storage and excludes audio/locks from the payload. The UI integration test uses the actual React composer with simulated recording and HTTP responses; no physical microphone or live provider success is claimed.

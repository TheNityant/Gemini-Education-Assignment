-- Run once in Supabase SQL Editor (or npm run db:migrate). No browser access.
BEGIN;
CREATE SCHEMA IF NOT EXISTS carefully;
REVOKE ALL ON SCHEMA carefully FROM PUBLIC;
CREATE TABLE IF NOT EXISTS carefully.sessions (
  token_hash text PRIMARY KEY CHECK (length(token_hash) = 64),
  expires_at bigint NOT NULL,
  payload jsonb NOT NULL,
  leases jsonb NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX IF NOT EXISTS carefully_sessions_expiry ON carefully.sessions(expires_at);
CREATE TABLE IF NOT EXISTS carefully.rate_limits (
  bucket_key text PRIMARY KEY,
  expires_at bigint NOT NULL,
  hits integer NOT NULL
);
CREATE INDEX IF NOT EXISTS carefully_rate_limits_expiry ON carefully.rate_limits(expires_at);
ALTER TABLE carefully.sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE carefully.rate_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON ALL TABLES IN SCHEMA carefully FROM PUBLIC;
-- Supabase API roles must not access session records, even with custom grants.
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON SCHEMA carefully FROM anon, authenticated;
    REVOKE ALL ON ALL TABLES IN SCHEMA carefully FROM anon, authenticated;
  END IF;
END $$;
COMMIT;

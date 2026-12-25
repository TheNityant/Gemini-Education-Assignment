import { createHash } from 'node:crypto';
import { SESSION_TTL, sessionHash, savedSession, restoredSession, expiredSession } from './session-repository.js';
import { ProviderError } from './providers.js';

export class PostgresSessionStore {
  constructor(pool, { now = Date.now } = {}) { this.pool = pool; this.now = now; this.distributed = true; }
  async health() { await this.pool.query('SELECT token_hash FROM carefully.sessions LIMIT 0'); return true; }
  async get(token) {
    const key = sessionHash(token); if (!key) return;
    const { rows } = await this.pool.query('SELECT payload FROM carefully.sessions WHERE token_hash=$1 AND expires_at>$2', [key, this.now()]);
    return rows[0] ? restoredSession(rows[0].payload) : undefined;
  }
  async transaction(fn) {
    const client = await this.pool.connect();
    try { await client.query('BEGIN'); await client.query("SET LOCAL statement_timeout = '10s'; SET LOCAL lock_timeout = '5s'"); const result = await fn(client); await client.query('COMMIT'); return result; }
    catch (error) { await client.query('ROLLBACK').catch(() => {}); throw error; }
    finally { client.release(); }
  }
  async create(token, session, previous) {
    const key = sessionHash(token); if (!key) throw new Error('Invalid session token');
    await this.transaction(async client => {
      // Transaction-scoped lock works with Supabase's transaction pooler.
      await client.query('SELECT pg_advisory_xact_lock(7264191)');
      const old = sessionHash(previous);
      if (old) await client.query('DELETE FROM carefully.sessions WHERE token_hash=$1', [old]);
      const { rows } = await client.query('SELECT count(*)::int AS count FROM carefully.sessions WHERE expires_at>$1', [this.now()]);
      if (rows[0].count >= 500) throw new ProviderError('The practice room is full. Please try again later.', 503);
      await client.query('INSERT INTO carefully.sessions(token_hash,expires_at,payload) VALUES($1,$2,$3)', [key, session.createdAt + SESSION_TTL, JSON.stringify(savedSession(session))]);
    });
  }
  async delete(token) {
    const key = sessionHash(token); if (!key) return false;
    const result = await this.pool.query('DELETE FROM carefully.sessions WHERE token_hash=$1', [key]); return result.rowCount > 0;
  }
  async transact(token, fn) {
    const key = sessionHash(token); if (!key) throw expiredSession();
    return this.transaction(async client => {
      const { rows } = await client.query('SELECT payload,leases FROM carefully.sessions WHERE token_hash=$1 AND expires_at>$2 FOR UPDATE', [key, this.now()]);
      if (!rows[0]) throw expiredSession();
      const record = { session: restoredSession(rows[0].payload), leases: rows[0].leases };
      const result = fn(record);
      if (result?.then) throw new Error('Session transactions must not perform asynchronous work');
      await client.query('UPDATE carefully.sessions SET payload=$2,leases=$3 WHERE token_hash=$1', [key, JSON.stringify(savedSession(record.session)), JSON.stringify(record.leases)]);
      return result;
    });
  }
  async prune(at = this.now()) {
    await this.pool.query('DELETE FROM carefully.sessions WHERE expires_at<=$1', [at]);
    await this.pool.query('DELETE FROM carefully.rate_limits WHERE expires_at<=$1', [at]);
  }
  async rateLimit(identity, at = this.now()) {
    const window = Math.floor(at / 60000), expires = (window + 1) * 60000;
    const key = createHash('sha256').update(`${identity}:${window}`).digest('hex');
    const { rows } = await this.pool.query('INSERT INTO carefully.rate_limits(bucket_key,expires_at,hits) VALUES($1,$2,1) ON CONFLICT(bucket_key) DO UPDATE SET hits=carefully.rate_limits.hits+1 RETURNING hits', [key, expires]);
    return { allowed: rows[0].hits <= 80, remaining: Math.max(0, 80 - rows[0].hits), reset: Math.max(1, Math.ceil((expires-at)/1000)) };
  }
  async close() { await this.pool.end(); }
}

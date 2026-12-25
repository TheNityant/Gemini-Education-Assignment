import { DatabaseSync } from 'node:sqlite';
import { createHash } from 'node:crypto';
import { mkdirSync, chmodSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

// One Node process owns this store. Keep locks/audio transient; persist only
// the fictional dialogue, feedback, lifetime and aggregate usage.
export class SQLiteSessionStore {
  constructor(filename, { ttl = 30 * 60 * 1000 } = {}) {
    this.ttl = ttl;
    this.cache = new Map();
    const path = filename === ':memory:' ? filename : resolve(filename);
    if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
    this.db = new DatabaseSync(path);
    if (path !== ':memory:') chmodSync(path, 0o600);
    this.db.exec('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, expires_at INTEGER NOT NULL, payload TEXT NOT NULL); CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires_at);');
    this.read = this.db.prepare('SELECT payload FROM sessions WHERE token_hash = ?');
    this.write = this.db.prepare('INSERT INTO sessions (token_hash, expires_at, payload) VALUES (?, ?, ?) ON CONFLICT(token_hash) DO UPDATE SET expires_at=excluded.expires_at, payload=excluded.payload');
    this.remove = this.db.prepare('DELETE FROM sessions WHERE token_hash = ?');
    this.expire = this.db.prepare('DELETE FROM sessions WHERE expires_at <= ?');
    this.count = this.db.prepare('SELECT COUNT(*) AS count FROM sessions');
  }
  key(token) { return typeof token === 'string' && /^[a-f0-9]{64}$/.test(token) ? createHash('sha256').update(token).digest('hex') : null; }
  get size() { return Number(this.count.get().count); }
  get(token) {
    const key = this.key(token);
    if (!key) return undefined;
    if (this.cache.has(key)) return this.cache.get(key);
    const row = this.read.get(key);
    if (!row) return undefined;
    const session = { ...JSON.parse(row.payload), busy: false, audio: new Map(), speechPending: new Map() };
    this.cache.set(key, session);
    return session;
  }
  has(token) { return Boolean(this.get(token)); }
  set(token, session) {
    const key = this.key(token);
    if (!key) throw new Error('Invalid session token');
    const { audio, speechPending, busy, ...saved } = session;
    this.write.run(key, session.createdAt + this.ttl, JSON.stringify(saved));
    this.cache.set(key, session);
    return this;
  }
  delete(token) {
    const key = this.key(token);
    if (!key) return false;
    this.cache.delete(key);
    return this.remove.run(key).changes > 0;
  }
  prune(now = Date.now()) {
    this.expire.run(now);
    for (const [key, session] of this.cache) if (session.createdAt + this.ttl <= now) this.cache.delete(key);
  }
  close() { this.cache.clear(); this.db.close(); }
}

import { createHash } from 'node:crypto';
import { ProviderError } from './providers.js';

export const SESSION_TTL = 30 * 60 * 1000;
export const sessionHash = token => typeof token === 'string' && /^[a-f0-9]{64}$/.test(token) ? createHash('sha256').update(token).digest('hex') : null;
export const savedSession = ({ audio, speechPending, busy, ...session }) => session;
export const restoredSession = session => ({ ...session, busy: false, audio: new Map(), speechPending: new Map() });
export const expiredSession = () => new ProviderError('This practice has expired. Start a new session.', 401);

// This adapter keeps SQLite/offline development working. Cloud deployments use
// PostgresSessionStore, whose transaction is protected by a database row lock.
const adapters = new WeakMap();
export function repositoryFor(store, now) {
  if (store.transact) return store;
  if (!adapters.has(store)) adapters.set(store, new LocalSessionRepository(store, now));
  return adapters.get(store);
}
class LocalSessionRepository {
  constructor(store, now) { this.store = store; this.now = now; this.leases = new Map(); }
  async get(token) {
    const s = this.store.get(token);
    if (s && s.createdAt + SESSION_TTL > this.now()) return s;
    if (s) await this.delete(token);
  }
  async create(token, session, previous) {
    if (previous) await this.delete(previous);
    if (this.store.size >= 500) throw new ProviderError('The practice room is full. Please try again later.', 503);
    this.store.set(token, session);
  }
  async delete(token) { this.leases.delete(token); return this.store.delete(token); }
  async transact(token, fn) {
    // No await between reading and writing: synchronous critical section.
    const session = this.store.get(token);
    if (!session || session.createdAt + SESSION_TTL <= this.now()) throw expiredSession();
    const record = { session, leases: { ...this.leases.get(token) } };
    const result = fn(record);
    if (result?.then) throw new Error('Session transactions must not perform asynchronous work');
    this.store.set(token, record.session); this.leases.set(token, record.leases);
    return result;
  }
  async prune(at) {
    if (this.store.prune) this.store.prune(at);
    else for (const [key, s] of this.store) if (s.createdAt + SESSION_TTL <= at) this.store.delete(key);
    for (const key of this.leases.keys()) if (!this.store.has(key)) this.leases.delete(key);
  }
  async health() { return true; }
}

import { databasePool } from './database.js';
import { PostgresSessionStore } from './postgres-store.js';

export async function sessionStoreForEnvironment(env = process.env) {
  if (env.DATABASE_URL) return new PostgresSessionStore(databasePool(env));
  if (env.VERCEL === '1') throw new Error('Configure DATABASE_URL before using the Vercel API');
  const { SQLiteSessionStore } = await import('./session-store.js');
  return new SQLiteSessionStore(env.SESSION_DB_PATH || './data/sessions.sqlite');
}

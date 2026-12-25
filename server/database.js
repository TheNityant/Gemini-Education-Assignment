import { Pool } from 'pg';
import { safeError } from './safe-error.js';
import { attachDatabasePool } from '@vercel/functions';

export function databaseOptions(env = process.env) {
  if (!env.DATABASE_URL) throw new Error('DATABASE_URL is required for cloud sessions');
  let url;
  try { url = new URL(env.DATABASE_URL); } catch { throw new Error('DATABASE_URL must be a valid Postgres connection string'); }
  if (!['postgres:', 'postgresql:'].includes(url.protocol)) throw new Error('DATABASE_URL must be a Postgres connection string');
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) && env.VERCEL !== '1';
  // Enforce verified TLS remotely. URL sslmode=require must not override it.
  for (const key of ['sslmode', 'sslcert', 'sslkey', 'sslrootcert']) url.searchParams.delete(key);
  return { connectionString: url.href, ssl: local ? false : { rejectUnauthorized: true, ...(env.DATABASE_SSL_CA ? { ca: env.DATABASE_SSL_CA.replace(/\\n/g, '\n') } : {}) }, max: 2, connectionTimeoutMillis: 10000, idleTimeoutMillis: 5000, query_timeout: 12000, allowExitOnIdle: true };
}
export function databasePool(env = process.env) {
  const pool = new Pool(databaseOptions(env));
  pool.on('error', error => console.error('[database_connection_failure]', safeError(error)));
  if (env.VERCEL === '1') attachDatabasePool(pool);
  return pool;
}

import test from 'node:test';
import assert from 'node:assert/strict';
import { databaseOptions } from '../server/database.js';
import { sessionStoreForEnvironment } from '../server/runtime.js';

test('cloud database configuration verifies TLS, uses a small pool, and never falls back to SQLite on Vercel', async () => {
  const options = databaseOptions({ DATABASE_URL: 'postgresql://postgres.demo:fictional@aws-0-example.pooler.supabase.com:6543/postgres?sslmode=require' });
  assert.equal(options.ssl.rejectUnauthorized, true);
  assert.equal(new URL(options.connectionString).searchParams.has('sslmode'), false);
  assert.equal(options.max, 2);
  const ca = databaseOptions({ DATABASE_URL: 'postgresql://u:p@cloud.example:6543/db', DATABASE_SSL_CA: 'line1\\nline2' });
  assert.equal(ca.ssl.ca, 'line1\nline2');
  assert.equal(databaseOptions({ DATABASE_URL: 'postgresql://u:p@localhost:5432/db' }).ssl, false);
  assert.equal(databaseOptions({ DATABASE_URL: 'postgresql://u:p@localhost:5432/db', VERCEL: '1' }).ssl.rejectUnauthorized, true);
  await assert.rejects(sessionStoreForEnvironment({ VERCEL: '1' }), /DATABASE_URL/);
});

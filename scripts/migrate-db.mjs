import { readFile } from 'node:fs/promises';
import { databasePool } from '../server/database.js';
let pool;
try {
  pool = databasePool();
  await pool.query(await readFile(new URL('../database/schema.sql', import.meta.url), 'utf8'));
  console.log('Cloud session schema is ready. No conversation data was imported.');
} catch {
  console.error('Database migration failed. Check DATABASE_URL, verified TLS and schema permissions. No credentials are printed.');
  process.exitCode = 1;
} finally { await pool?.end(); }

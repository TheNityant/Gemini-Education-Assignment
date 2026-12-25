import test from 'node:test';
import assert from 'node:assert/strict';
import { safeError } from '../server/safe-error.js';
test('safe diagnostics preserve TLS, network, SQL and nested causes without leaking messages', () => {
  const secret = 'postgresql://private:password@private.example/db';
  for (const code of ['SELF_SIGNED_CERT_IN_CHAIN', 'ENOTFOUND', 'ETIMEDOUT', '28P01', '42P01']) assert.deepEqual(safeError({ code, message: secret }), { category: code });
  assert.equal(safeError({ cause: { code: 'ECONNREFUSED', message: secret } }).category, 'ECONNREFUSED');
  assert.equal(safeError({ message: 'Connection terminated due to connection timeout '+secret }).category, 'database_connection_timeout');
  assert.equal(safeError({ message: 'Tenant or user not found '+secret }).category, 'database_pooler_identity');
  assert.equal(safeError({ message: 'Cannot set property query which has only a getter' }).category, 'node_request_helpers_conflict');
  assert.equal(JSON.stringify(safeError(new TypeError(secret))).includes(secret), false);
});

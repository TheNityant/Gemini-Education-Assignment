// Classify known failures without logging arbitrary messages, URLs or credentials.
const known = new Set(['ECONNREFUSED','ECONNRESET','ETIMEDOUT','ENOTFOUND','EAI_AGAIN','ENETUNREACH','EHOSTUNREACH','DEPTH_ZERO_SELF_SIGNED_CERT','SELF_SIGNED_CERT_IN_CHAIN','UNABLE_TO_VERIFY_LEAF_SIGNATURE','UNABLE_TO_GET_ISSUER_CERT_LOCALLY','CERT_HAS_EXPIRED','ERR_TLS_CERT_ALTNAME_INVALID']);
export function safeError(error) {
  const queue = [error], seen = new Set();
  while (queue.length && seen.size < 12) {
    const e = queue.shift(); if (!e || seen.has(e)) continue; seen.add(e);
    const code = typeof e.code === 'string' ? e.code : '';
    if (known.has(code) || /^[0-9A-Z]{5}$/.test(code)) return { category: code };
    const message = typeof e.message === 'string' ? e.message.toLowerCase() : '';
    if (/self.signed|certificate chain|unable to verify/.test(message)) return { category: 'database_tls_certificate' };
    if (/timeout|timed out|connection terminated due to connection timeout/.test(message)) return { category: 'database_connection_timeout' };
    if (/tenant or user not found/.test(message)) return { category: 'database_pooler_identity' };
    if (/sasl|scram/.test(message)) return { category: 'database_authentication' };
    if (/database_url/.test(message)) return { category: 'database_configuration' };
    if (/cannot set property.*(?:body|query)|only a getter/.test(message)) return { category: 'node_request_helpers_conflict' };
    if (e.cause) queue.push(e.cause);
    if (Array.isArray(e.errors)) queue.push(...e.errors);
  }
  return { category: 'internal_error', type: error instanceof TypeError ? 'TypeError' : error instanceof RangeError ? 'RangeError' : 'Error' };
}

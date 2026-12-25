import { replyAdapterVersion } from './providers.js';

export async function diagnoseApp(address = 'http://localhost:3000', fetcher = globalThis.fetch) {
  const base = new URL(address);
  if (!['http:', 'https:'].includes(base.protocol) || base.username || base.password || base.search || base.hash || base.pathname !== '/') throw new Error('Use the application origin only, for example http://localhost:3000.');
  let cookie = '';
  const report = { origin: base.origin, expectedAdapter: replyAdapterVersion };
  const request = (path, method = 'GET', body) => fetcher(`${base.origin}/api/${path}`, { method, headers: { Origin: base.origin, ...(body ? { 'Content-Type': 'application/json' } : {}), ...(cookie ? { Cookie: cookie } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(45000) });
  const cleanError = body => typeof body?.error === 'string' ? body.error.replace(/[\u0000-\u001f\u007f]/g, ' ').slice(0, 1200) : 'Request failed.';
  try {
    const configResponse = await request('config');
    const config = await configResponse.json();
    report.configStatus = configResponse.status;
    if (!configResponse.ok) { report.error = 'The application configuration request failed.'; return report; }
    report.provider = config.llmProvider;
    report.runningAdapter = config.replyAdapterVersion || '(older backend: no version)';
    report.staleBackend = config.replyAdapterVersion !== replyAdapterVersion;
    if (report.staleBackend) { report.error = 'The running backend differs from this checkout. Stop the old backend process and restart npm run dev.'; return report; }
    if (!config.liveAvailable) { report.error = 'The running backend has no configured live model/key.'; return report; }
    const sessionResponse = await request('session', 'POST', { mode: 'live' });
    report.sessionStatus = sessionResponse.status;
    const session = await sessionResponse.json();
    if (!sessionResponse.ok) { report.error = cleanError(session); return report; }
    cookie = sessionResponse.headers.get('set-cookie')?.split(';')[0] || '';
    if (!cookie) { report.error = 'The test session did not return a cookie.'; return report; }
    const response = await request('turn', 'POST', { text: 'Hello Margaret. My name is Alex. We can leave the shower for later. Would you like a cup of tea?' });
    report.turnStatus = response.status;
    const result = await response.json();
    report.validApplicationReply = response.ok && result.status === 'active' && result.messages?.at(-1)?.role === 'resident' && typeof result.messages.at(-1).text === 'string';
    if (!response.ok) report.error = cleanError(result);
    // Do not include generated dialogue, cookies or reasoning in this report.
    return report;
  } catch { report.error = 'The application could not be reached, timed out or returned an unexpected response. Start frontend and backend first.'; return report; }
  finally {
    if (cookie) {
      try { report.cleanupStatus = (await request('session', 'DELETE')).status; }
      catch { report.cleanupStatus = 'failed; the isolated test session will expire normally'; }
    }
  }
}

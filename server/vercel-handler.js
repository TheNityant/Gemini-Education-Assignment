import { safeError } from './safe-error.js';
import { createApp } from './app.js';
import { sessionStoreForEnvironment } from './runtime.js';

const endpoints = new Set(['health', 'config', 'session', 'turn', 'pause', 'finish', 'transcribe', 'speech', 'stream-token']);
export function createVercelHandler({ getApp = async () => { if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required for the Vercel API'); return createApp({ sessionStore: await sessionStoreForEnvironment(), serveFrontend: false }); } } = {}) {
  let application;
  return async function handler(req, res) {
    try {
      if (!application) application = Promise.resolve().then(getApp).catch(error => { application = undefined; throw error; });
      const app = await application;
      const url = new URL(req.url, 'https://practice.invalid');
      const pathEndpoint = url.pathname.replace(/^\/api\//, '');
      const endpoint = pathEndpoint === 'index' ? url.searchParams.get('endpoint') : pathEndpoint;
      if (!endpoints.has(endpoint)) { res.statusCode = 404; res.setHeader('Content-Type', 'application/json'); return res.end(JSON.stringify({ error: 'API route not found.' })); }
      req.url = `/api/${endpoint}`;
      return await new Promise((resolve, reject) => { res.once('finish', resolve); res.once('close', resolve); app(req, res, reject); });
    } catch (error) {
      console.error('[api_unavailable]', safeError(error));
      if (!res.headersSent) { res.statusCode = 503; res.setHeader('Cache-Control', 'no-store'); res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify({ error: 'The practice service is not configured or is temporarily unavailable. Please retry shortly.' })); }
    }
  }
}

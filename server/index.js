import { createApp } from './app.js';
import { configuration, replyAdapterVersion } from './providers.js';
import { sessionStoreForEnvironment } from './runtime.js';
const sessions = await sessionStoreForEnvironment();
await sessions.prune();
const cleanup = setInterval(() => Promise.resolve(sessions.prune()).catch(() => console.error('Session cleanup failed; check database health.')), 60000);
cleanup.unref();
const argument = name => { const index = process.argv.indexOf(name); return index >= 0 ? process.argv[index + 1] : undefined; };
const port = Number(argument('--port') || process.env.PORT) || 3001;
const host = argument('--host') || '0.0.0.0';
const config = configuration();
const server = createApp({ config, sessionStore: sessions }).listen(port, host, () => {
  console.log(`Margaret practice room listening on ${port}`);
  console.log(`Reply provider: ${config.llmProvider}; host: ${new URL(config.llmUrl).hostname}`);
  console.log(`Reply adapter: ${replyAdapterVersion}`);
  if (!config.llmKey || !config.model) console.log('Live replies need the selected provider key and exact model ID configured in .env.');
});
for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, () => server.close(() => { clearInterval(cleanup); sessions.close(); process.exit(0); }));

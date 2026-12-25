import { createApp } from './app.js';
import { configuration, replyAdapterVersion } from './providers.js';
import { SQLiteSessionStore } from './session-store.js';
const sessions = new SQLiteSessionStore(process.env.SESSION_DB_PATH || './data/sessions.sqlite');
sessions.prune();
const cleanup = setInterval(() => sessions.prune(), 60000);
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

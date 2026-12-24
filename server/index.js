import { createApp } from './app.js';
const argument = name => { const index = process.argv.indexOf(name); return index >= 0 ? process.argv[index + 1] : undefined; };
const port = Number(argument('--port') || process.env.PORT) || 3001;
const host = argument('--host') || '0.0.0.0';
const server = createApp().listen(port, host, () => console.log(`Margaret practice room listening on ${port}`));
for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, () => server.close(() => process.exit(0)));

import { spawn } from 'node:child_process';
const processes = [spawn(process.execPath, ['--env-file-if-exists=.env', '--watch', 'server/index.js'], { stdio: 'inherit', env: { ...process.env, PORT: '3001' } }), spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--host', '0.0.0.0', '--port', process.env.PORT || '3000'], { stdio: 'inherit' })];
const stop = () => { for (const child of processes) child.kill('SIGTERM'); };
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, stop);
for (const child of processes) child.on('exit', code => { if (code) { stop(); process.exitCode = code; } });

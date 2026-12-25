import { diagnoseApp } from '../server/app-diagnostics.js';
console.log('Checking the running app with a separate fictional test session. One model turn may be billed; your browser conversation is not read or changed.');
try {
  const report = await diagnoseApp(process.argv[2] || 'http://localhost:3000');
  console.log(JSON.stringify(report, null, 2));
  process.exitCode = report.validApplicationReply ? 0 : 1;
} catch (error) { console.error(error.message); process.exitCode = 1; }

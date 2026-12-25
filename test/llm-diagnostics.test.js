import test from 'node:test';
import assert from 'node:assert/strict';
import { diagnoseLLM, redactDiagnostic } from '../server/llm-diagnostics.js';
import { configuration } from '../server/providers.js';

test('diagnostic probes distinguish app payload rejection from model access without exposing secrets', async () => {
  const bodies = [];
  const config = configuration({ ASSEMBLYAI_API_KEY: 'private-key' });
  const result = await diagnoseLLM(config, async (_url, init) => {
    bodies.push(JSON.parse(init.body));
    return bodies.length === 1 ? new Response(JSON.stringify({ detail: 'Unsupported system role; private-key', metadata: { errors: ['messages must alternate'] } }), { status: 400 }) : new Response(JSON.stringify({ choices: [{ message: { content: 'hello' } }] }), { status: 200 });
  });
  assert.equal(result.reports.length, 2);
  assert.equal(result.reports[0].status, 400);
  assert.equal(result.reports[1].status, 200);
  assert.equal(bodies[0].messages[0].role, 'system');
  assert.deepEqual(bodies[1].messages.map(m => m.role), ['user']);
  assert.equal('temperature' in bodies[1], false);
  assert.match(result.reports[0].error.detail, /Unsupported system role/);
  assert.doesNotMatch(JSON.stringify(result), /private-key/);
});

test('successful diagnostic validates the reply format without dumping model output or making extra calls', async () => {
  let calls = 0;
  const result = await diagnoseLLM(configuration({ ASSEMBLYAI_API_KEY: 'fake' }), async () => {
    calls++;
    return new Response(JSON.stringify({ choices: [{ message: { content: '{"mode":"resident","affect":"heard","reply":"Fictional reply."}' } }] }), { status: 200 });
  });
  assert.equal(calls, 1);
  assert.equal(result.reports[0].validReplyFormat, true);
  assert.doesNotMatch(JSON.stringify(result), /Fictional reply/);
  assert.deepEqual(redactDiagnostic({ authorization: 'secret', message: 'Bearer abc123 and secret', prompt: 'private' }, ['secret']), { authorization: '[redacted]', message: 'Bearer [redacted] and [redacted]', prompt: '[redacted]' });
});

test('diagnostic identifies reasoning-only/token-limit output without exposing generated text', async () => {
  const result = await diagnoseLLM(configuration({ LLM_PROVIDER: 'nebius', NEBIUS_API_KEY: 'fake', NEBIUS_MODEL: 'nvidia/Nemotron-3_5-Lightning' }), async () => new Response(JSON.stringify({ choices: [{ finish_reason: 'length', message: { content: '', reasoning_content: 'discarded-internal-fixture' } }] }), { status: 200 }));
  const report = result.reports[0];
  assert.equal(report.validReplyFormat, false);
  assert.equal(report.formatIssue, 'token_limit');
  assert.equal(report.finishReason, 'length');
  assert.equal(report.reasoningPresent, true);
  assert.doesNotMatch(JSON.stringify(result), /discarded-internal-fixture/);
});

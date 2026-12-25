import { configuration } from '../server/providers.js';
import { diagnoseLLM } from '../server/llm-diagnostics.js';

console.log('Testing fixed fictional inputs only. This makes one small model request, or two if the first returns HTTP 400/422; normal provider charges may apply.');
try {
  const result = await diagnoseLLM(configuration());
  console.log(JSON.stringify(result, null, 2));
  const first = result.reports[0];
  process.exitCode = first.status === 200 && first.validReplyFormat ? 0 : 1;
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}

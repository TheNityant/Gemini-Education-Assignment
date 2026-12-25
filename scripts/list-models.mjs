import { configuration, modelAuthorization } from '../server/providers.js';
try {
  const config = configuration();
  if (!config.llmKey) throw new Error('Configure NEBIUS_API_KEY locally in .env for Token Factory, with LLM_PROVIDER=nebius.');
  const endpoint = config.llmUrl.replace(/\/chat\/completions$/, '/models');
  const response = await fetch(endpoint, { headers: { authorization: modelAuthorization(config) }, signal: AbortSignal.timeout(20000) });
  if (!response.ok) throw new Error(`Model catalogue request returned HTTP ${response.status}. Check the selected provider and key locally.`);
  const result = await response.json();
  const models = (result.data || []).map(m => m.id).filter(id => typeof id === 'string');
  console.log(JSON.stringify({ provider: config.llmProvider, endpoint, nemotronModels: models.filter(id => /nemotron/i.test(id)), modelSetting: config.llmProvider === 'nebius' ? 'NEBIUS_MODEL' : 'LLM_MODEL', note: `This list came from ${config.llmProvider}, not another provider. Copy an exact ID into ${config.llmProvider === 'nebius' ? 'NEBIUS_MODEL' : 'LLM_MODEL'} only for this provider. Listing does not prove inference access or credits.` }, null, 2));
} catch (error) { console.error(error.message); process.exitCode = 1; }

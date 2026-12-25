import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseEnv } from 'node:util';
import { configuration, replyAdapterVersion } from '../server/providers.js';

try {
  const config = configuration();
  const path = resolve('.env');
  const file = existsSync(path) ? parseEnv(readFileSync(path, 'utf8')) : {};
  const settings = ['LLM_PROVIDER', 'LLM_MODEL', 'NEBIUS_MODEL', 'NEBIUS_BASE_URL'];
  const overriddenSettings = settings.filter(name => file[name] !== undefined && process.env[name] !== file[name]);
  let model = config.model;
  for (const secret of [config.llmKey, config.assemblyKey].filter(Boolean)) model = model.split(secret).join('[redacted]');
  console.log(JSON.stringify({
    envFileFound: existsSync(path),
    provider: config.llmProvider,
    replyAdapterVersion,
    model: model || '(not configured)',
    endpoint: config.llmUrl,
    modelKeyConfigured: Boolean(config.llmKey),
    speechKeyConfigured: Boolean(config.assemblyKey),
    overriddenSettings,
    nextStep: config.llmProvider !== 'nebius' ? 'For Token Factory, replace LLM_PROVIDER with nebius in .env and clear any conflicting shell setting.' : !config.model ? 'Run npm run models:llm, then set NEBIUS_MODEL to an exact ID.' : 'Run npm run diagnose:llm to check inference. This command checked configuration only.',
  }, null, 2));
} catch (error) { console.error(error.message); process.exitCode = 1; }

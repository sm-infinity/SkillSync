import 'dotenv/config';

function required(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}

function normalizedPostgresUrl(name: string): string {
  const url = new URL(required(name));
  const sslMode = url.searchParams.get('sslmode');
  if (sslMode === 'prefer' || sslMode === 'require' || sslMode === 'verify-ca') {
    // node-postgres currently treats these legacy aliases as verify-full.
    // Make that effective behavior explicit so its future default cannot weaken TLS.
    url.searchParams.set('sslmode', 'verify-full');
  }
  return url.toString();
}

const nodeEnv = process.env.NODE_ENV ?? 'development';
const port = Number(process.env.PORT ?? 4000);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PORT must be an integer between 1 and 65535');
}
const trustProxyHops = Number(process.env.TRUST_PROXY_HOPS ?? 0);
if (!Number.isInteger(trustProxyHops) || trustProxyHops < 0 || trustProxyHops > 10) {
  throw new Error('TRUST_PROXY_HOPS must be an integer between 0 and 10');
}

const webUrl = new URL(required('WEB_URL'));
const pythonServiceUrlValue = process.env.PYTHON_SERVICE_URL?.trim();
if (pythonServiceUrlValue) {
  const url = new URL(pythonServiceUrlValue);
  if (url.protocol !== 'https:' && !(nodeEnv !== 'production' && url.protocol === 'http:')) {
    throw new Error('PYTHON_SERVICE_URL must use HTTPS in production');
  }
}
const authorizedParties = (process.env.CLERK_AUTHORIZED_PARTIES ?? webUrl.origin)
  .split(',')
  .map((entry) => entry.trim())
  .filter(Boolean);
const storageCorsAllowedOrigins = (process.env.STORAGE_CORS_ALLOWED_ORIGINS?.trim() || webUrl.origin)
  .split(',')
  .map((entry) => entry.trim())
  .filter(Boolean)
  .map((entry) => new URL(entry).origin);
if (storageCorsAllowedOrigins.length === 0) throw new Error('STORAGE_CORS_ALLOWED_ORIGINS must contain at least one web origin');
const greenhouseBoardTokens = [...new Set((process.env.GREENHOUSE_BOARD_TOKENS ?? '')
  .split(',')
  .map((entry) => entry.trim())
  .filter(Boolean))];
if (greenhouseBoardTokens.some((token) => !/^[A-Za-z0-9_-]{1,100}$/.test(token))) {
  throw new Error('GREENHOUSE_BOARD_TOKENS must contain comma-separated Greenhouse board tokens');
}
const llmProviders = ['openai', 'gemini', 'anthropic', 'openrouter'] as const;
export type LlmProvider = typeof llmProviders[number];
const llmProviderValue = process.env.LLM_PROVIDER?.trim() || 'gemini';
if (!llmProviders.includes(llmProviderValue as LlmProvider)) throw new Error('LLM_PROVIDER must be openai, gemini, anthropic, or openrouter');
const llmFallbackProviders = [...new Set((process.env.LLM_FALLBACK_PROVIDERS ?? '')
  .split(',').map((entry) => entry.trim()).filter(Boolean))];
if (llmFallbackProviders.some((provider) => !llmProviders.includes(provider as LlmProvider))) {
  throw new Error('LLM_FALLBACK_PROVIDERS must contain supported provider names');
}
let llmFeatureModels: Record<string, { provider: LlmProvider; model: string }> = {};
if (process.env.LLM_FEATURE_MODELS_JSON?.trim()) {
  try {
    const parsed: unknown = JSON.parse(process.env.LLM_FEATURE_MODELS_JSON);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error();
    for (const [feature, value] of Object.entries(parsed)) {
      if (!/^[a-z][a-z0-9_]{1,63}$/.test(feature) || !value || typeof value !== 'object' || Array.isArray(value)) throw new Error();
      const config = value as Record<string, unknown>;
      if (typeof config.provider !== 'string' || !llmProviders.includes(config.provider as LlmProvider) || typeof config.model !== 'string' || !config.model.trim() || config.model.length > 200) throw new Error();
      llmFeatureModels[feature] = { provider: config.provider as LlmProvider, model: config.model.trim() };
    }
  } catch {
    throw new Error('LLM_FEATURE_MODELS_JSON must map feature names to {provider, model} objects');
  }
}
let llmModelPricing: Record<string, { inputUsdPerMillion: number; outputUsdPerMillion: number }> = {};
if (process.env.LLM_MODEL_PRICING_JSON?.trim()) {
  try {
    const parsed: unknown = JSON.parse(process.env.LLM_MODEL_PRICING_JSON);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error();
    for (const [modelKey, value] of Object.entries(parsed)) {
      if (!/^(openai|gemini|anthropic|openrouter):.{1,200}$/.test(modelKey) || !value || typeof value !== 'object' || Array.isArray(value)) throw new Error();
      const pricing = value as Record<string, unknown>;
      if (typeof pricing.inputUsdPerMillion !== 'number' || !Number.isFinite(pricing.inputUsdPerMillion) || pricing.inputUsdPerMillion < 0 || typeof pricing.outputUsdPerMillion !== 'number' || !Number.isFinite(pricing.outputUsdPerMillion) || pricing.outputUsdPerMillion < 0) throw new Error();
      llmModelPricing[modelKey] = { inputUsdPerMillion: pricing.inputUsdPerMillion, outputUsdPerMillion: pricing.outputUsdPerMillion };
    }
  } catch {
    throw new Error('LLM_MODEL_PRICING_JSON must map provider:model keys to non-negative per-million-token prices');
  }
}

const awsStorageConfigured = Boolean(
  process.env.AWS_ACCESS_KEY_ID?.trim() || process.env.AWS_SECRET_ACCESS_KEY?.trim()
  || process.env.AWS_ENDPOINT_URL_S3?.trim() || process.env.AWS_ENDPOINT_URL?.trim(),
);
const storageCredentials = awsStorageConfigured ? {
  accessKeyId: process.env.AWS_ACCESS_KEY_ID?.trim() || undefined,
  secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY?.trim() || undefined,
  endpoint: process.env.AWS_ENDPOINT_URL_S3?.trim() || process.env.AWS_ENDPOINT_URL?.trim() || undefined,
  region: process.env.AWS_REGION?.trim() || undefined,
} : {
  accessKeyId: process.env.PRISMA_S3_ACCESS_KEY_ID?.trim() || undefined,
  secretAccessKey: process.env.PRISMA_S3_SECRET_ACCESS_KEY?.trim() || undefined,
  endpoint: process.env.PRISMA_S3_ENDPOINT?.trim() || undefined,
  region: process.env.PRISMA_S3_REGION?.trim() || undefined,
};

export const env = {
  nodeEnv,
  port,
  trustProxyHops,
  webOrigin: webUrl.origin,
  apiBaseUrl: process.env.API_BASE_URL ?? `http://localhost:${port}`,
  databaseUrl: normalizedPostgresUrl('DATABASE_URL'),
  redisUrl: process.env.REDIS_URL?.trim() || undefined,
  clerkSecretKey: required('CLERK_SECRET_KEY'),
  clerkPublishableKey: required('CLERK_PUBLISHABLE_KEY'),
  authorizedParties,
  geminiApiKey: process.env.GEMINI_API_KEY?.trim() || undefined,
  geminiModel: process.env.GEMINI_MODEL?.trim() || 'gemini-3.8-flash',
  geminiEmbeddingModel: process.env.GEMINI_EMBEDDING_MODEL?.trim() || 'gemini-embedding-001',
  llmProvider: llmProviderValue as LlmProvider,
  llmFallbackProviders: llmFallbackProviders as LlmProvider[],
  llmFeatureModels,
  llmModelPricing,
  openaiApiKey: process.env.OPENAI_API_KEY?.trim() || undefined,
  openaiModel: process.env.OPENAI_MODEL?.trim() || 'gpt-4.1-mini',
  anthropicApiKey: process.env.ANTHROPIC_API_KEY?.trim() || undefined,
  anthropicModel: process.env.ANTHROPIC_MODEL?.trim() || 'claude-haiku-4-5',
  openrouterApiKey: process.env.OPENROUTER_API_KEY?.trim() || undefined,
  openrouterModel: process.env.OPENROUTER_MODEL?.trim() || 'openai/gpt-4.1-mini',
  livekitUrl: process.env.LIVEKIT_URL?.trim() || undefined,
  livekitApiKey: process.env.LIVEKIT_API_KEY?.trim() || undefined,
  livekitApiSecret: process.env.LIVEKIT_API_SECRET?.trim() || undefined,
  interviewAgentCallbackSecret: process.env.INTERVIEW_AGENT_CALLBACK_SECRET?.trim() || undefined,
  livekitAgentName: process.env.LIVEKIT_AGENT_NAME?.trim() || 'skillsync-interviewer',
  storageAccessKeyId: storageCredentials.accessKeyId,
  storageSecretAccessKey: storageCredentials.secretAccessKey,
  storageEndpoint: storageCredentials.endpoint,
  storageRegion: storageCredentials.region,
  storageBucket: process.env.NEON_STORAGE_BUCKET?.trim() || process.env.PRISMA_S3_BUCKET?.trim() || undefined,
  pythonServiceUrl: pythonServiceUrlValue?.replace(/\/$/, ''),
  pythonServiceSecret: process.env.PYTHON_SERVICE_SECRET?.trim() || undefined,
  pythonProcessingTimeoutMs: Number(process.env.PYTHON_PROCESSING_TIMEOUT ?? 300_000),
  greenhouseBoardTokens,
  storageCorsAllowedOrigins,
  bodyLimitBytes: 1_048_576,
};

if (!Number.isInteger(env.pythonProcessingTimeoutMs) || env.pythonProcessingTimeoutMs < 1_000 || env.pythonProcessingTimeoutMs > 300_000) {
  throw new Error('PYTHON_PROCESSING_TIMEOUT must be between 1000 and 300000 milliseconds');
}
if ((env.pythonServiceUrl && !env.pythonServiceSecret) || (!env.pythonServiceUrl && env.pythonServiceSecret)) {
  throw new Error('PYTHON_SERVICE_URL and PYTHON_SERVICE_SECRET must be configured together');
}

const livekitSettings = [env.livekitUrl, env.livekitApiKey, env.livekitApiSecret];
if (livekitSettings.some(Boolean) && livekitSettings.some((value) => !value)) {
  throw new Error('LIVEKIT_URL, LIVEKIT_API_KEY, and LIVEKIT_API_SECRET must be set together');
}

const storageSettings = [env.storageAccessKeyId, env.storageSecretAccessKey, env.storageEndpoint, env.storageRegion];
if (storageSettings.some(Boolean) && storageSettings.some((value) => !value)) {
  throw new Error('Set the access key, secret key, endpoint, and region together using either AWS_* or PRISMA_S3_* variables');
}

if (!env.databaseUrl.startsWith('postgres://') && !env.databaseUrl.startsWith('postgresql://')) {
  throw new Error('DATABASE_URL must use the postgres:// or postgresql:// scheme');
}

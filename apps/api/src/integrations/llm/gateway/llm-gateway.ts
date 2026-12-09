import { env, type LlmProvider } from '../../../config/env.js';
import { HttpError } from '../../../lib/http.js';
import { logEvent } from '../../../lib/logger.js';
import { getConfiguredFeatureModel, getProviderConfig } from './provider-registry.js';
import { supportsFeature } from './capability-registry.js';
import type { LlmFeature, StructuredGenerationRequest, StructuredGenerationResponse } from './types.js';

const RETRIES = 2;
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function statusCode(error: unknown): number | null {
  if (!error || typeof error !== 'object') return null;
  const value = 'status' in error ? error.status : null;
  return typeof value === 'number' ? value : null;
}

function isTransient(error: unknown): boolean {
  const status = statusCode(error);
  const name = error instanceof Error ? error.name : '';
  if (/timeout|connection/i.test(name)) return true;
  return status === null || status === 408 || status === 409 || status === 429 || status >= 500;
}

function normalizeProviderError(error: unknown, feature: LlmFeature, timeoutMs: number, provider: LlmProvider, model: string): HttpError {
  if (error instanceof HttpError) return error;
  if (error instanceof Error && /timeout/i.test(error.name)) {
    return new HttpError(504, 'AI_PROVIDER_TIMEOUT', `The ${feature.replaceAll('_', ' ')} request timed out after ${timeoutMs / 1000} seconds`);
  }
  const status = statusCode(error);
  if (status === 429) return new HttpError(503, 'AI_RATE_LIMITED', 'The AI provider is rate limited; please retry shortly');
  if (status === 401 || status === 403) return new HttpError(502, 'AI_PROVIDER_AUTH_ERROR', `${provider} rejected the configured credentials or model access (HTTP ${status})`);
  if (status === 400) return new HttpError(502, 'AI_PROVIDER_BAD_REQUEST', `${provider} rejected the ${model} structured request (HTTP 400). Check the model access and structured-output configuration.`);
  if (status !== null) return new HttpError(502, 'AI_PROVIDER_ERROR', `${provider} could not complete the request (HTTP ${status})`);
  return new HttpError(502, 'AI_PROVIDER_UNAVAILABLE', 'The AI provider is temporarily unavailable');
}

function getFeatureConfig(feature: LlmFeature) {
  return getConfiguredFeatureModel(feature);
}

function normalizeSchema(schema: Record<string, unknown>): Record<string, unknown> {
  const normalize = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(normalize);
    if (!value || typeof value !== 'object') return value;
    const object = value as Record<string, unknown>;
    const next = Object.fromEntries(Object.entries(object).map(([key, nested]) => [key, normalize(nested)]));
    if (next.type === 'object' && next.properties && typeof next.properties === 'object' && !Array.isArray(next.properties)) {
      const properties = next.properties as Record<string, unknown>;
      next.additionalProperties = false;
      next.required = Object.keys(properties);
    }
    return next;
  };
  return normalize(schema) as Record<string, unknown>;
}

function estimateCostMicros(provider: LlmProvider, model: string, inputTokens: number | null, outputTokens: number | null): bigint | null {
  const pricing = env.llmModelPricing[`${provider}:${model}`];
  if (!pricing || inputTokens === null || outputTokens === null) return null;
  const microUsd = inputTokens * pricing.inputUsdPerMillion + outputTokens * pricing.outputUsdPerMillion;
  return Number.isFinite(microUsd) ? BigInt(Math.max(0, Math.round(microUsd))) : null;
}

export async function generateStructured(request: StructuredGenerationRequest): Promise<StructuredGenerationResponse> {
  if (!request.prompt.trim() || request.prompt.length > 250_000) throw new HttpError(400, 'AI_REQUEST_INVALID', 'The AI prompt is empty or too large');
  if (!Number.isFinite(request.temperature) || request.temperature < 0 || request.temperature > 2) throw new HttpError(400, 'AI_REQUEST_INVALID', 'The AI temperature is invalid');
  if (!Number.isInteger(request.timeoutMs) || request.timeoutMs < 1_000 || request.timeoutMs > 120_000) throw new HttpError(400, 'AI_REQUEST_INVALID', 'The AI timeout is invalid');
  if (request.jsonSchema.type !== 'object' || !request.jsonSchema.properties || typeof request.jsonSchema.properties !== 'object') throw new HttpError(400, 'AI_REQUEST_INVALID', 'Structured AI requests require an object JSON schema');
  const jsonSchema = normalizeSchema(request.jsonSchema);
  const primary = getFeatureConfig(request.feature);
  const providers = [...new Set([primary.provider, ...env.llmFallbackProviders])] as LlmProvider[];
  const startedAt = Date.now();
  const deadline = startedAt + request.timeoutMs;
  let lastError: unknown;
  let lastProvider = primary.provider;
  let lastModel = primary.model;

  providerLoop: for (const providerName of providers) {
    if (Date.now() + 1_000 >= deadline) break;
    const provider = getProviderConfig(providerName);
    if (!provider.apiKey) {
      if (providerName === primary.provider) lastError = new HttpError(503, 'AI_PROVIDER_NOT_CONFIGURED', `The ${providerName} AI provider is not configured`);
      continue;
    }
    const model = providerName === primary.provider ? primary.model : provider.model;
    if (!supportsFeature(providerName, model, request.feature)) {
      if (providerName === primary.provider) lastError = new HttpError(503, 'AI_CAPABILITY_UNAVAILABLE', `The configured ${providerName} model does not support structured output for ${request.feature}`);
      continue;
    }

    for (let attempt = 0; attempt <= RETRIES; attempt += 1) {
      const remainingMs = deadline - Date.now();
      const attemptStartedAt = Date.now();
      if (remainingMs < 1_000) {
        lastError = new HttpError(504, 'AI_PROVIDER_TIMEOUT', `The ${request.feature.replaceAll('_', ' ')} request timed out after ${request.timeoutMs / 1000} seconds`);
        break providerLoop;
      }
      try {
        const result = await provider.generate({ ...request, timeoutMs: remainingMs, jsonSchema, model, apiKey: provider.apiKey });
        let parsed: unknown;
        try { parsed = JSON.parse(result.text); }
        catch { throw new HttpError(502, 'AI_INVALID_RESPONSE', 'The AI provider returned invalid JSON'); }
        if (!parsed || typeof parsed !== 'object') throw new HttpError(502, 'AI_INVALID_RESPONSE', 'The AI provider returned an invalid structured response');
        return {
          ...result,
          costMicros: result.costMicros ?? estimateCostMicros(result.provider, result.model, result.inputTokens, result.outputTokens),
          latencyMs: Date.now() - startedAt,
        };
      } catch (error) {
        lastError = error;
        lastProvider = providerName;
        lastModel = model;
        const status = statusCode(error);
        logEvent('warn', 'llm.provider_attempt_failed', {
          feature: request.feature,
          provider: providerName,
          model,
          status,
          errorType: error instanceof Error ? error.name : 'UnknownError',
          errorCode: error && typeof error === 'object' && 'code' in error && typeof error.code === 'string' ? error.code : undefined,
          attemptDurationMs: Date.now() - attemptStartedAt,
          elapsedMs: Date.now() - startedAt,
        });
        if (error instanceof HttpError && error.code === 'AI_INVALID_RESPONSE') break;
        if (!isTransient(error) || attempt >= RETRIES) break;
        const backoff = 250 * 2 ** attempt + Math.floor(Math.random() * 100);
        if (Date.now() + backoff + 1_000 >= deadline) break;
        await sleep(backoff);
      }
    }
  }

  throw normalizeProviderError(lastError, request.feature, request.timeoutMs, lastProvider, lastModel);
}

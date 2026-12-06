import { env } from '../../../config/env.js';
import { generateWithAnthropic } from '../providers/anthropic.js';
import { generateWithGemini } from '../providers/gemini.js';
import { generateWithOpenAI } from '../providers/openai.js';
import { generateWithOpenRouter } from '../providers/openrouter.js';
import { supportsFeature } from './capability-registry.js';
import type { LlmProvider } from '../../../config/env.js';
import type { LlmFeature, ProviderAdapter } from './types.js';

const adapters: Record<LlmProvider, ProviderAdapter> = {
  openai: generateWithOpenAI,
  gemini: generateWithGemini,
  anthropic: generateWithAnthropic,
  openrouter: generateWithOpenRouter,
};

export function getProviderConfig(provider: LlmProvider): { apiKey: string | undefined; model: string; generate: ProviderAdapter } {
  const config = {
    openai: { apiKey: env.openaiApiKey, model: env.openaiModel },
    gemini: { apiKey: env.geminiApiKey, model: env.geminiModel },
    anthropic: { apiKey: env.anthropicApiKey, model: env.anthropicModel },
    openrouter: { apiKey: env.openrouterApiKey, model: env.openrouterModel },
  }[provider];
  return { apiKey: config.apiKey, model: config.model, generate: adapters[provider] };
}

export function getProviderModel(provider: LlmProvider): string {
  return getProviderConfig(provider).model;
}

export function getConfiguredFeatureModel(feature: string): { provider: LlmProvider; model: string } {
  return env.llmFeatureModels[feature] ?? { provider: env.llmProvider, model: getProviderModel(env.llmProvider) };
}

export function getFeatureProviderTargets(feature: LlmFeature): Array<{ provider: LlmProvider; model: string }> {
  const primary = getConfiguredFeatureModel(feature);
  const providers = [...new Set([primary.provider, ...env.llmFallbackProviders])];
  return providers.flatMap((provider) => {
    const config = getProviderConfig(provider);
    const model = provider === primary.provider ? primary.model : config.model;
    return config.apiKey && supportsFeature(provider, model, feature) ? [{ provider, model }] : [];
  });
}

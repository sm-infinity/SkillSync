import type { LlmProvider } from '../../../config/env.js';
import type { ModelCapabilities } from './types.js';

const structuredText: ModelCapabilities = {
  textGeneration: true,
  structuredOutputs: true,
  embeddings: false,
  imageInputs: false,
  realtimeInteraction: false,
};

const embeddingOnly: ModelCapabilities = {
  textGeneration: false,
  structuredOutputs: false,
  embeddings: true,
  imageInputs: false,
  realtimeInteraction: false,
};

const models: Record<string, ModelCapabilities> = {
  'gemini:gemini-3.8-flash': structuredText,
  'gemini:gemini-embedding-001': embeddingOnly,
  'openai:gpt-4.1-mini': structuredText,
  'openai:gpt-4o-mini': structuredText,
  'anthropic:claude-haiku-4-5': structuredText,
  'anthropic:claude-sonnet-4-6': structuredText,
  'openrouter:openai/gpt-4.1-mini': structuredText,
  'openrouter:openai/gpt-4o-mini': structuredText,
  'openrouter:anthropic/claude-haiku-4-5': structuredText,
};

export function getModelCapabilities(provider: LlmProvider, model: string): ModelCapabilities | undefined {
  return models[`${provider}:${model}`];
}

export function isKnownModel(provider: LlmProvider, model: string): boolean {
  return getModelCapabilities(provider, model) !== undefined;
}

export function supportsEmbeddings(provider: LlmProvider, model: string): boolean {
  return getModelCapabilities(provider, model)?.embeddings === true;
}

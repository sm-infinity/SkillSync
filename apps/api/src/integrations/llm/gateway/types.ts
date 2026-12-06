import type { LlmProvider } from '../../../config/env.js';

export type LlmFeature = 'roadmap' | 'resume_quality' | 'resume_profile_extraction' | 'interview_questions' | 'interview_evaluation';

export type StructuredGenerationRequest = {
  feature: LlmFeature;
  prompt: string;
  jsonSchema: Record<string, unknown>;
  temperature: number;
  timeoutMs: number;
};

export type StructuredGenerationResponse = {
  provider: LlmProvider;
  model: string;
  text: string;
  inputTokens: number | null;
  outputTokens: number | null;
  costMicros: bigint | null;
  latencyMs: number;
};

export type ProviderRequest = StructuredGenerationRequest & { model: string; apiKey: string };
export type ProviderAdapter = (request: ProviderRequest) => Promise<Omit<StructuredGenerationResponse, 'latencyMs'>>;

export type ModelCapabilities = {
  textGeneration: boolean;
  structuredOutputs: boolean;
  embeddings: boolean;
  imageInputs: boolean;
  realtimeInteraction: boolean;
};

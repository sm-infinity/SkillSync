import type { LlmProvider } from '../../../config/env.js';
import { getModelCapabilities } from './model-registry.js';
import type { LlmFeature } from './types.js';

const featureCapabilities: Record<LlmFeature, 'structuredOutputs'> = {
  roadmap: 'structuredOutputs',
  resume_quality: 'structuredOutputs',
  resume_profile_extraction: 'structuredOutputs',
  interview_questions: 'structuredOutputs',
  interview_evaluation: 'structuredOutputs',
};

export function supportsFeature(provider: LlmProvider, model: string, feature: LlmFeature): boolean {
  return getModelCapabilities(provider, model)?.[featureCapabilities[feature]] === true;
}

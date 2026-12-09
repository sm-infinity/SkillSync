import OpenAI from 'openai';
import type { ProviderAdapter } from '../gateway/types.js';

export const generateWithOpenAI: ProviderAdapter = async (request) => {
  const client = new OpenAI({ apiKey: request.apiKey, maxRetries: 0, timeout: request.timeoutMs });
  const response = await client.responses.create({
    model: request.model,
    input: request.prompt,
    temperature: request.temperature,
    max_output_tokens: 4_096,
    text: { format: { type: 'json_schema', name: 'skillsync_response', strict: true, schema: request.jsonSchema } },
  }, { timeout: request.timeoutMs, maxRetries: 0 });
  return {
    provider: 'openai', model: response.model || request.model, text: response.output_text.trim(),
    inputTokens: response.usage?.input_tokens ?? null,
    outputTokens: response.usage?.output_tokens ?? null,
    costMicros: null,
  };
};

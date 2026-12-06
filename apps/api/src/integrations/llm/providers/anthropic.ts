import Anthropic from '@anthropic-ai/sdk';
import type { ProviderAdapter } from '../gateway/types.js';

export const generateWithAnthropic: ProviderAdapter = async (request) => {
  const client = new Anthropic({ apiKey: request.apiKey, maxRetries: 0, timeout: request.timeoutMs });
  const response = await client.messages.create({
    model: request.model,
    max_tokens: 4_096,
    messages: [{ role: 'user', content: request.prompt }],
    output_config: { format: { type: 'json_schema', schema: request.jsonSchema } },
  }, { timeout: request.timeoutMs, maxRetries: 0 });
  return {
    provider: 'anthropic', model: response.model, text: response.content.filter((block) => block.type === 'text').map((block) => block.text).join('').trim(),
    inputTokens: response.usage.input_tokens,
    outputTokens: response.usage.output_tokens,
    costMicros: null,
  };
};

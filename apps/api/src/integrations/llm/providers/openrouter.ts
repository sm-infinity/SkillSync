import { OpenRouter } from '@openrouter/sdk';
import type { ProviderAdapter } from '../gateway/types.js';

export const generateWithOpenRouter: ProviderAdapter = async (request) => {
  const client = new OpenRouter({ apiKey: request.apiKey });
  const response = await client.chat.send({
    chatRequest: {
      model: request.model,
      messages: [{ role: 'user', content: request.prompt }],
      temperature: request.temperature,
      maxTokens: 4_096,
      responseFormat: {
        type: 'json_schema',
        jsonSchema: { name: 'skillsync_response', strict: true, schema: request.jsonSchema },
      },
      provider: { requireParameters: true },
    },
  }, { timeoutMs: request.timeoutMs, retries: { strategy: 'none' } });
  const choice = response.choices[0];
  const content = choice?.message.content;
  const text = typeof content === 'string' ? content : Array.isArray(content) ? content.flatMap((part) => 'text' in part ? [part.text] : []).join('') : '';
  return {
    provider: 'openrouter', model: response.model || request.model, text: text.trim(),
    inputTokens: response.usage?.promptTokens ?? null,
    outputTokens: response.usage?.completionTokens ?? null,
    costMicros: response.usage?.cost == null ? null : BigInt(Math.round(response.usage.cost * 1_000_000)),
  };
};

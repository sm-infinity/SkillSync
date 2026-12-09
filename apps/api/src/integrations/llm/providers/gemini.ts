import { GoogleGenAI } from '@google/genai';
import type { ProviderAdapter } from '../gateway/types.js';

export const generateWithGemini: ProviderAdapter = async (request) => {
  const client = new GoogleGenAI({
    apiKey: request.apiKey,
    // Vertex AI Express Mode keys use the AQ.* format and are rejected by the
    // Gemini Developer API endpoint.
    vertexai: request.apiKey.startsWith('AQ.'),
    httpOptions: { timeout: request.timeoutMs, retryOptions: { attempts: 1 } },
  });
  const response = await client.models.generateContent({
    model: request.model,
    contents: request.prompt,
    config: {
      temperature: request.temperature,
      maxOutputTokens: 4_096,
      responseMimeType: 'application/json',
      responseJsonSchema: request.jsonSchema,
      httpOptions: { timeout: request.timeoutMs, retryOptions: { attempts: 1 } },
    },
  });
  return {
    provider: 'gemini', model: response.modelVersion ?? request.model, text: response.text?.trim() ?? '',
    inputTokens: response.usageMetadata?.promptTokenCount ?? null,
    outputTokens: response.usageMetadata?.candidatesTokenCount ?? null,
    costMicros: null,
  };
};

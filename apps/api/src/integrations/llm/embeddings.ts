import { GoogleGenAI } from '@google/genai';
import { env } from '../../config/env.js';
import { HttpError } from '../../lib/http.js';
import { supportsEmbeddings } from './gateway/model-registry.js';

export const EMBEDDING_DIMENSIONS = 1_536;

export async function generateEmbeddings(texts: string[], taskType: 'RETRIEVAL_DOCUMENT' | 'RETRIEVAL_QUERY'): Promise<number[][]> {
  if (!env.geminiApiKey) throw new HttpError(503, 'AI_PROVIDER_NOT_CONFIGURED', 'Gemini embeddings are not configured');
  if (!supportsEmbeddings('gemini', env.geminiEmbeddingModel)) throw new HttpError(503, 'AI_CAPABILITY_UNAVAILABLE', 'The configured Gemini model does not support embeddings');
  if (texts.length === 0 || texts.length > 100 || texts.some((text) => !text.trim() || text.length > 24_000)) {
    throw new HttpError(400, 'AI_REQUEST_INVALID', 'The embedding input is empty or too large');
  }
  const client = new GoogleGenAI({ apiKey: env.geminiApiKey, vertexai: env.geminiApiKey.startsWith('AQ.') });
  const response = await client.models.embedContent({
    model: env.geminiEmbeddingModel,
    contents: texts,
    config: {
      taskType,
      outputDimensionality: EMBEDDING_DIMENSIONS,
      httpOptions: { timeout: 20_000, retryOptions: { attempts: 1 } },
    },
  });
  const embeddings = response.embeddings?.map((embedding) => embedding.values ?? []) ?? [];
  if (embeddings.length !== texts.length || embeddings.some((vector) => vector.length !== EMBEDDING_DIMENSIONS || vector.some((value) => !Number.isFinite(value)))) {
    throw new HttpError(502, 'AI_INVALID_RESPONSE', 'The embedding provider returned an invalid vector');
  }
  return embeddings;
}

export function embeddingModelIdentity(): string {
  return `gemini:${env.geminiEmbeddingModel}:${EMBEDDING_DIMENSIONS}`;
}

import { z } from 'zod';
import { env } from '../../config/env.js';
import { HttpError } from '../../lib/http.js';

const extractionSchema = z.object({
  mime_type: z.string(),
  byte_count: z.number().int().positive(),
  page_count: z.number().int().positive(),
  character_count: z.number().int().positive(),
  extraction_method: z.enum(['native', 'ocr', 'mixed', 'docx']),
  pages: z.array(z.object({
    page_number: z.number().int().positive().nullable(),
    text: z.string().min(1).max(30_000),
    extraction_method: z.enum(['native', 'ocr', 'docx']),
    character_count: z.number().int().nonnegative(),
  }).strict()).min(1).max(30),
  text: z.string().min(1).max(300_000),
}).strict();

export type ResumeExtraction = z.infer<typeof extractionSchema>;

export async function extractResumeDocument(input: {
  downloadUrl: string;
  mimeType: string;
  fileSize: number;
  traceId: string;
}): Promise<ResumeExtraction> {
  if (!env.pythonServiceUrl || !env.pythonServiceSecret) {
    throw new HttpError(503, 'PROCESSING_SERVICE_NOT_CONFIGURED', 'Resume processing is not configured');
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), env.pythonProcessingTimeoutMs);
  try {
    const response = await fetch(`${env.pythonServiceUrl}/internal/v1/documents/extract`, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${env.pythonServiceSecret}`,
        'content-type': 'application/json',
        'x-trace-id': input.traceId,
      },
      body: JSON.stringify({
        download_url: input.downloadUrl,
        mime_type: input.mimeType,
        expected_size: input.fileSize,
      }),
      signal: controller.signal,
    });
    if (!response.ok) {
      const status = response.status === 413 ? 413 : response.status === 422 ? 422 : response.status === 503 ? 503 : 502;
      throw new HttpError(status, 'DOCUMENT_EXTRACTION_FAILED', 'The resume document could not be extracted');
    }
    const result = extractionSchema.safeParse(await response.json());
    if (!result.success || result.data.byte_count !== input.fileSize || result.data.mime_type !== input.mimeType) {
      throw new HttpError(502, 'INVALID_PROCESSING_RESPONSE', 'The document processor returned an invalid result');
    }
    return result.data;
  } catch (error) {
    if (error instanceof HttpError) throw error;
    if (controller.signal.aborted) throw new HttpError(504, 'PROCESSING_TIMEOUT', 'Resume extraction took too long');
    throw new HttpError(502, 'PROCESSING_SERVICE_UNAVAILABLE', 'The resume processor is temporarily unavailable');
  } finally {
    clearTimeout(timeout);
  }
}

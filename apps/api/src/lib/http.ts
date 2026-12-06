import type { IncomingMessage, ServerResponse } from 'node:http';

export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

export type JsonObject = Record<string, unknown>;

export async function readJson(req: IncomingMessage, maxBytes: number): Promise<JsonObject> {
  const chunks: Buffer[] = [];
  let bytes = 0;
  for await (const chunk of req) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    bytes += buffer.length;
    if (bytes > maxBytes) throw new HttpError(413, 'PAYLOAD_TOO_LARGE', 'Request body is too large');
    chunks.push(buffer);
  }
  if (bytes === 0) return {};
  let body: unknown;
  try {
    body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new HttpError(400, 'INVALID_JSON', 'Request body must be valid JSON');
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new HttpError(400, 'INVALID_BODY', 'Request body must be a JSON object');
  }
  return body as JsonObject;
}

export function sendJson(
  res: ServerResponse,
  status: number,
  data: unknown,
  meta?: Record<string, unknown>,
): void {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify({ success: status < 400, ...(status < 400 ? { data, ...(meta ? { meta } : {}) } : { error: data }) }));
}

export function stringField(
  value: unknown,
  field: string,
  options: { optional?: boolean; max?: number; nullable?: boolean } = {},
): string | null | undefined {
  if (value === undefined && options.optional) return undefined;
  if (value === null && options.nullable) return null;
  if (typeof value !== 'string') throw new HttpError(400, 'VALIDATION_ERROR', `${field} must be a string`);
  const normalized = value.trim();
  if (!normalized && options.optional) return undefined;
  if (options.max && normalized.length > options.max) {
    throw new HttpError(400, 'VALIDATION_ERROR', `${field} must be at most ${options.max} characters`);
  }
  return normalized;
}

export function stringArray(
  value: unknown,
  field: string,
  maxItems = 50,
  maxLength = 120,
): string[] {
  if (!Array.isArray(value) || value.length > maxItems) {
    throw new HttpError(400, 'VALIDATION_ERROR', `${field} must be an array with at most ${maxItems} items`);
  }
  return [...new Set(value.map((item) => {
    if (typeof item !== 'string' || item.trim().length === 0 || item.trim().length > maxLength) {
      throw new HttpError(400, 'VALIDATION_ERROR', `${field} contains an invalid item`);
    }
    return item.trim();
  }))];
}

export function enumField<T extends string>(value: unknown, field: string, allowed: readonly T[]): T {
  if (typeof value !== 'string' || !allowed.includes(value as T)) {
    throw new HttpError(400, 'VALIDATION_ERROR', `${field} has an unsupported value`);
  }
  return value as T;
}

export function dateField(value: unknown, field: string, optional = true): string | null | undefined {
  if (value === undefined && optional) return undefined;
  if (value === null && optional) return null;
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new HttpError(400, 'VALIDATION_ERROR', `${field} must be a date in YYYY-MM-DD format`);
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.valueOf()) || date.toISOString().slice(0, 10) !== value) {
    throw new HttpError(400, 'VALIDATION_ERROR', `${field} is not a valid calendar date`);
  }
  return value;
}

export function setSecurityHeaders(res: ServerResponse): void {
  res.setHeader('x-content-type-options', 'nosniff');
  res.setHeader('x-frame-options', 'DENY');
  res.setHeader('referrer-policy', 'no-referrer');
  res.setHeader('content-security-policy', "default-src 'none'; frame-ancestors 'none'");
  res.setHeader('cross-origin-resource-policy', 'same-site');
}

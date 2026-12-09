import { createHash, randomUUID } from 'node:crypto';
import { z } from 'zod';
import { db } from '../../prisma/db.js';

const greenhouseBoardSchema = z.object({ name: z.string().trim().min(1).max(200) });
const greenhouseJobsSchema = z.object({
  jobs: z.array(z.unknown()).max(20_000),
});
const greenhouseJobSchema = z.object({
  id: z.number().int().positive(),
  title: z.string().trim().min(1).max(300),
  absolute_url: z.string().url().max(2_048).refine((value) => new URL(value).protocol === 'https:'),
  updated_at: z.string().datetime({ offset: true }).optional(),
  location: z.object({ name: z.string().trim().max(300) }).nullable().optional(),
  content: z.string().max(250_000).optional(),
}).passthrough();

const API_ORIGIN = 'https://boards-api.greenhouse.io';
const REQUEST_TIMEOUT_MS = 20_000;
const MAX_RESPONSE_BYTES = 24 * 1024 * 1024;

function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

function decodeEntities(value: string): string {
  let decoded = value;
  for (let pass = 0; pass < 2; pass += 1) {
    decoded = decoded
      .replace(/&amp;/gi, '&').replace(/&lt;/gi, '<').replace(/&gt;/gi, '>')
      .replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, "'")
      .replace(/&#(\d+);/g, (_, number: string) => String.fromCodePoint(Number(number)))
      .replace(/&#x([\da-f]+);/gi, (_, number: string) => String.fromCodePoint(Number.parseInt(number, 16)));
  }
  return decoded;
}

function plainDescription(content: string | undefined): string {
  if (!content) return 'No job description was provided by the source.';
  return decodeEntities(content)
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, ' ')
    .replace(/<\/(?:p|div|li|h[1-6]|tr|section|article)\s*>/gi, '\n')
    .replace(/<br\s*\/?\s*>/gi, '\n')
    .replace(/<[^>]*>/g, ' ')
    .replace(/[\t\u00a0 ]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, 100_000) || 'No job description was provided by the source.';
}

async function getJson(url: URL): Promise<unknown> {
  const response = await fetch(url, {
    headers: { accept: 'application/json', 'user-agent': 'SkillSyncJobDiscovery/1.0' },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`GREENHOUSE_HTTP_${response.status}`);
  const contentLength = Number(response.headers.get('content-length') ?? 0);
  if (contentLength > MAX_RESPONSE_BYTES) throw new Error('GREENHOUSE_RESPONSE_TOO_LARGE');
  if (!response.body) throw new Error('GREENHOUSE_EMPTY_RESPONSE');
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    totalBytes += value.byteLength;
    if (totalBytes > MAX_RESPONSE_BYTES) {
      await reader.cancel();
      throw new Error('GREENHOUSE_RESPONSE_TOO_LARGE');
    }
    chunks.push(value);
  }
  const body = new TextDecoder().decode(Buffer.concat(chunks));
  try {
    return JSON.parse(body) as unknown;
  } catch {
    throw new Error('GREENHOUSE_INVALID_JSON');
  }
}

async function ensureCompany(name: string) {
  const normalized = name.toLocaleLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().replace(/\s+/g, ' ');
  const existing = await db.orm.public.Company.where({ normalized }).first();
  if (existing) return existing;
  try {
    return await db.orm.public.Company.create({ id: randomUUID(), name, normalized });
  } catch (error) {
    const raced = await db.orm.public.Company.where({ normalized }).first();
    if (raced) return raced;
    throw error;
  }
}

async function ensureSource(token: string) {
  const name = `Greenhouse: ${token}`;
  const existing = await db.orm.public.JobSource.where({ name }).first();
  if (existing) {
    if (!existing.isEnabled) {
      const enabled = await db.orm.public.JobSource.where({ id: existing.id }).update({ isEnabled: true });
      if (enabled) return enabled;
      const raced = await db.orm.public.JobSource.where({ name }).first();
      if (raced) return raced;
      throw new Error('GREENHOUSE_SOURCE_DISAPPEARED');
    }
    return existing;
  }
  try {
    return await db.orm.public.JobSource.create({
      id: randomUUID(),
      name,
      kind: 'greenhouse_job_board_api',
      baseUrl: `https://job-boards.greenhouse.io/${token}`,
      termsUrl: 'https://docs.greenhouse.io/job-board',
      isEnabled: true,
    });
  } catch (error) {
    const raced = await db.orm.public.JobSource.where({ name }).first();
    if (raced) return raced;
    throw error;
  }
}

async function ingestBoard(token: string) {
  const source = await ensureSource(token);
  const runId = randomUUID();
  const startedAt = new Date();
  await db.orm.public.JobIngestionRun.create({ id: runId, sourceId: source.id, status: 'processing', startedAt });

  try {
    const boardUrl = new URL(`/v1/boards/${encodeURIComponent(token)}`, API_ORIGIN);
    const jobsUrl = new URL(`/v1/boards/${encodeURIComponent(token)}/jobs`, API_ORIGIN);
    jobsUrl.searchParams.set('content', 'true');
    const [boardResult, jobsResult] = await Promise.all([getJson(boardUrl), getJson(jobsUrl)]);
    const board = greenhouseBoardSchema.parse(boardResult);
    const jobsEnvelope = greenhouseJobsSchema.parse(jobsResult);
    const company = await ensureCompany(board.name);
    const fetchedAt = new Date();
    const feed = jobsEnvelope.jobs.flatMap((value) => {
      const parsed = greenhouseJobSchema.safeParse(value);
      return parsed.success ? [parsed.data] : [];
    });
    const seen = new Set<string>();
    let inserted = 0;
    let updated = 0;
    let unchanged = 0;

    for (const post of feed) {
      const externalId = String(post.id);
      seen.add(externalId);
      const title = post.title.trim().replace(/\s+/g, ' ');
      const description = plainDescription(post.content);
      const location = post.location?.name?.trim() || null;
      const normalizedFields = { title, description, location, applicationUrl: post.absolute_url };
      const contentHash = sha256(JSON.stringify(normalizedFields));
      const ingestion = await db.orm.public.JobSourceIngestion.where({ sourceId: source.id, externalId }).first();
      let jobId = ingestion?.jobId ?? null;
      const currentJob = jobId ? await db.orm.public.Job.where({ id: jobId }).first() : await db.orm.public.Job.where({ sourceId: source.id, sourceExternalId: externalId }).first();
      jobId = currentJob?.id ?? null;

      if (!currentJob) {
        const created = await db.orm.public.Job.create({
          id: randomUUID(), sourceId: source.id, sourceExternalId: externalId, companyId: company.id,
          ...normalizedFields, country: null, arrangement: 'unknown', employmentType: null,
          seniority: null, minExperience: null, maxExperience: null,
          salaryCurrency: null, publishedAt: null, lastVerifiedAt: fetchedAt, expiresAt: null,
          status: 'active', descriptionHash: sha256(description),
        });
        jobId = created.id;
        inserted += 1;
      } else {
        const previousHash = ingestion?.contentHash ?? currentJob.descriptionHash;
        if (previousHash === contentHash && currentJob.status === 'active' && currentJob.companyId === company.id) {
          await db.orm.public.Job.where({ id: currentJob.id }).update({ lastVerifiedAt: fetchedAt });
          unchanged += 1;
        } else {
          await db.orm.public.Job.where({ id: currentJob.id }).update({
            ...normalizedFields,
            companyId: company.id,
            lastVerifiedAt: fetchedAt,
            expiresAt: null,
            status: 'active',
            descriptionHash: sha256(description),
          });
          updated += 1;
        }
      }

      if (ingestion) {
        await db.orm.public.JobSourceIngestion.where({ id: ingestion.id }).update({
          externalUrl: post.absolute_url,
          contentHash,
          jobId,
          lastSeenAt: fetchedAt,
        });
      } else {
        await db.orm.public.JobSourceIngestion.create({
          id: randomUUID(), sourceId: source.id, externalId, externalUrl: post.absolute_url,
          contentHash, jobId, firstSeenAt: fetchedAt, lastSeenAt: fetchedAt,
        });
      }
    }

    // A missing listing is considered closed only after both upstream requests
    // succeeded and the complete board response was parsed.
    const sourceJobs = await db.orm.public.Job.where({ sourceId: source.id, status: 'active' }).all();
    let closed = 0;
    const invalidRecords = jobsEnvelope.jobs.length - feed.length;
    if (invalidRecords === 0) {
      for (const job of sourceJobs) {
        if (job.sourceExternalId && !seen.has(job.sourceExternalId)) {
          await db.orm.public.Job.where({ id: job.id }).update({ status: 'closed', lastVerifiedAt: fetchedAt });
          closed += 1;
        }
      }
    }

    await db.orm.public.JobIngestionRun.where({ id: runId }).update({
      status: 'completed', completedAt: new Date(), fetchedCount: feed.length,
      error: null,
      metadata: { inserted, updated, unchanged, closed, invalidRecords },
    });
    return { source: source.name, fetched: feed.length, inserted, updated, unchanged, closed };
  } catch (error) {
    const errorCode = error instanceof Error && /^[A-Z0-9_]+$/.test(error.message) ? error.message : 'GREENHOUSE_INGESTION_FAILED';
    await db.orm.public.JobIngestionRun.where({ id: runId }).update({ status: 'failed', completedAt: new Date(), error: errorCode });
    throw new Error(errorCode);
  }
}

export async function ingestGreenhouseBoards(tokens: string[]) {
  const results = [];
  const failures: string[] = [];
  for (const token of tokens) {
    try {
      results.push(await ingestBoard(token));
    } catch (error) {
      failures.push(error instanceof Error ? error.message : 'GREENHOUSE_INGESTION_FAILED');
    }
  }
  if (failures.length) throw new Error(`GREENHOUSE_SOURCES_FAILED_${failures.length}`);
  return results;
}

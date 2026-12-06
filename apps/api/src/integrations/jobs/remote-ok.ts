import { createHash, randomUUID } from 'node:crypto';
import { z } from 'zod';
import { db } from '../../prisma/db.js';
import { saveJobSalary } from '../../prisma/raw-db.js';

const feedSchema = z.array(z.unknown()).max(2_000);
const remoteJobSchema = z.object({
  id: z.union([z.string().regex(/^\d{1,32}$/), z.number().int().positive()]),
  slug: z.string().trim().min(1).max(300),
  position: z.string().trim().min(1).max(300),
  company: z.string().trim().min(1).max(200),
  description: z.string().max(250_000).optional().default(''),
  location: z.string().trim().max(300).optional().default(''),
  date: z.string().datetime({ offset: true }).optional(),
  epoch: z.number().int().positive().optional(),
  tags: z.array(z.string().trim().max(80)).max(100).optional().default([]),
  salary_min: z.number().nonnegative().optional().default(0),
  salary_max: z.number().nonnegative().optional().default(0),
  url: z.string().url().optional(),
  apply_url: z.string().url().optional(),
}).passthrough();

const API_URL = 'https://remoteok.com/api';
const MAX_RESPONSE_BYTES = 24 * 1024 * 1024;

function stripHtml(value: string): string {
  return value.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, ' ')
    .replace(/<\/(?:p|div|li|h[1-6]|tr|section|article)\s*>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&').replace(/&lt;/gi, '<').replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"').replace(/&#39;|&apos;/gi, "'")
    .replace(/[\t\u00a0 ]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n')
    .trim().slice(0, 100_000);
}

function employmentType(tags: string[]) {
  const normalized = tags.join(' ').toLocaleLowerCase().replaceAll('_', '-');
  if (/\bfull[ -]time\b/.test(normalized)) return 'full_time' as const;
  if (/\bpart[ -]time\b/.test(normalized)) return 'part_time' as const;
  if (/\bcontract(or)?\b/.test(normalized)) return 'contract' as const;
  if (/\bintern(ship)?\b/.test(normalized)) return 'internship' as const;
  if (/\btemporary\b/.test(normalized)) return 'temporary' as const;
  return null;
}

async function fetchFeed(): Promise<unknown> {
  const response = await fetch(API_URL, {
    headers: { accept: 'application/json', 'user-agent': 'SkillSyncJobDiscovery/1.0' },
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) throw new Error(`REMOTE_OK_HTTP_${response.status}`);
  const contentLength = Number(response.headers.get('content-length') ?? 0);
  if (contentLength > MAX_RESPONSE_BYTES || !response.body) throw new Error('REMOTE_OK_RESPONSE_TOO_LARGE');
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_RESPONSE_BYTES) {
      await reader.cancel();
      throw new Error('REMOTE_OK_RESPONSE_TOO_LARGE');
    }
    chunks.push(value);
  }
  try {
    return JSON.parse(new TextDecoder().decode(Buffer.concat(chunks))) as unknown;
  } catch {
    throw new Error('REMOTE_OK_INVALID_JSON');
  }
}

async function ensureSource() {
  const name = 'Remote OK';
  const existing = await db.orm.public.JobSource.where({ name }).first();
  if (existing) {
    if (!existing.isEnabled) return await db.orm.public.JobSource.where({ id: existing.id }).update({ isEnabled: true }) ?? existing;
    return existing;
  }
  try {
    return await db.orm.public.JobSource.create({
      id: randomUUID(), name, kind: 'remoteok_json_feed', baseUrl: API_URL,
      termsUrl: 'https://remoteok.com/faq', isEnabled: true,
    });
  } catch (error) {
    const raced = await db.orm.public.JobSource.where({ name }).first();
    if (raced) return raced;
    throw error;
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

export async function ingestRemoteOk() {
  const source = await ensureSource();
  const runId = randomUUID();
  const startedAt = new Date();
  await db.orm.public.JobIngestionRun.create({ id: runId, sourceId: source.id, status: 'processing', startedAt });
  try {
    const envelope = feedSchema.parse(await fetchFeed());
    const records = envelope.filter((value) => value && typeof value === 'object' && !Array.isArray(value) && 'position' in value);
    const jobs = records.flatMap((value) => {
      const parsed = remoteJobSchema.safeParse(value);
      return parsed.success ? [parsed.data] : [];
    });
    const invalidRecords = records.length - jobs.length;
    const fetchedAt = new Date();
    let inserted = 0;
    let updated = 0;
    let unchanged = 0;
    for (const job of jobs) {
      const externalId = String(job.id);
      const applyUrl = job.url ?? job.apply_url;
      if (!applyUrl) continue;
      const resolvedUrl = new URL(applyUrl);
      if (resolvedUrl.protocol !== 'https:' || !['remoteok.com', 'www.remoteok.com'].includes(resolvedUrl.hostname.toLocaleLowerCase())) continue;
      const company = await ensureCompany(job.company);
      const description = stripHtml(job.description);
      const tags = job.tags.filter(Boolean);
      const normalizedFields = {
        title: job.position,
        description: tags.length ? `${description}\n\nTags: ${tags.join(', ')}`.trim().slice(0, 100_000) : description,
        location: job.location || 'Remote',
        applicationUrl: resolvedUrl.toString(),
      };
      const hash = createHash('sha256').update(JSON.stringify(normalizedFields)).digest('hex');
      const ingestion = await db.orm.public.JobSourceIngestion.where({ sourceId: source.id, externalId }).first();
      const current = ingestion?.jobId
        ? await db.orm.public.Job.where({ id: ingestion.jobId }).first()
        : await db.orm.public.Job.where({ sourceId: source.id, sourceExternalId: externalId }).first();
      const publishedAt = job.date ? new Date(job.date) : job.epoch ? new Date(job.epoch * 1_000) : null;
      const salaryMin = job.salary_min > 0 ? String(job.salary_min) : null;
      const salaryMax = job.salary_max > 0 ? String(job.salary_max) : null;
      let jobId = current?.id ?? null;
      if (!current) {
        const created = await db.orm.public.Job.create({
          id: randomUUID(), sourceId: source.id, sourceExternalId: externalId, companyId: company.id,
          ...normalizedFields, country: null, arrangement: 'remote', employmentType: employmentType(tags),
          seniority: null, minExperience: null, maxExperience: null,
          salaryCurrency: null, publishedAt, lastVerifiedAt: fetchedAt, expiresAt: null,
          status: 'active', descriptionHash: hash,
        });
        jobId = created.id;
        inserted += 1;
      } else if ((ingestion?.contentHash ?? current.descriptionHash) === hash && current.status === 'active' && current.companyId === company.id) {
        await db.orm.public.Job.where({ id: current.id }).update({ lastVerifiedAt: fetchedAt });
        unchanged += 1;
      } else {
        await db.orm.public.Job.where({ id: current.id }).update({
          ...normalizedFields, companyId: company.id, arrangement: 'remote', employmentType: employmentType(tags),
          salaryCurrency: null, publishedAt, lastVerifiedAt: fetchedAt,
          expiresAt: null, status: 'active', descriptionHash: hash,
        });
        jobId = current.id;
        updated += 1;
      }
      if (jobId) await saveJobSalary(jobId, { salaryMin: salaryMin === null ? null : Number(salaryMin), salaryMax: salaryMax === null ? null : Number(salaryMax) });
      if (ingestion) {
        await db.orm.public.JobSourceIngestion.where({ id: ingestion.id }).update({ externalUrl: resolvedUrl.toString(), contentHash: hash, jobId, lastSeenAt: fetchedAt });
      } else {
        await db.orm.public.JobSourceIngestion.create({
          id: randomUUID(), sourceId: source.id, externalId, externalUrl: resolvedUrl.toString(),
          contentHash: hash, jobId, firstSeenAt: fetchedAt, lastSeenAt: fetchedAt,
        });
      }
    }

    await db.orm.public.JobIngestionRun.where({ id: runId }).update({
      status: 'completed', completedAt: new Date(), fetchedCount: jobs.length,
      error: null, metadata: { inserted, updated, unchanged, invalidRecords, boundedFeed: true },
    });
    return { source: source.name, fetched: jobs.length, inserted, updated, unchanged, closed: 0, invalidRecords };
  } catch (error) {
    const errorCode = error instanceof Error && /^[A-Z0-9_]+$/.test(error.message) ? error.message : 'REMOTE_OK_INGESTION_FAILED';
    await db.orm.public.JobIngestionRun.where({ id: runId }).update({ status: 'failed', completedAt: new Date(), error: errorCode });
    throw new Error(errorCode);
  }
}

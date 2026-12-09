import { createHash, randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import { env } from '../config/env.js';
import { generateEmbeddings, embeddingModelIdentity, EMBEDDING_DIMENSIONS } from '../integrations/llm/embeddings.js';

const pool = new Pool({
  connectionString: env.databaseUrl,
  max: 4,
  connectionTimeoutMillis: 5_000,
  idleTimeoutMillis: 30_000,
  application_name: 'skillsync-api-search',
});
const queryEmbeddingCache = new Map<string, { vector: number[]; expiresAt: number }>();
const EMBEDDING_BATCH_SIZE = 5;
const EMBEDDING_BATCH_INTERVAL_MS = 20_000;
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export type JobSalary = { salaryMin: number | null; salaryMax: number | null };

/** PostgreSQL NUMERIC is intentionally unbounded in the database contract. */
export async function saveJobSalary(jobId: string, salary: JobSalary): Promise<void> {
  await pool.query(
    'UPDATE "Job" SET "salaryMin" = $2::numeric, "salaryMax" = $3::numeric WHERE "id" = $1::uuid',
    [jobId, salary.salaryMin, salary.salaryMax],
  );
}

/** Reads unbounded NUMERIC values without coercing them through Prisma's bounded Decimal mapping. */
export async function loadJobSalaries(jobIds: string[]): Promise<Map<string, JobSalary>> {
  if (jobIds.length === 0) return new Map();
  const result = await pool.query<{ id: string; salaryMin: string | null; salaryMax: string | null }>(
    'SELECT "id", "salaryMin"::text AS "salaryMin", "salaryMax"::text AS "salaryMax" FROM "Job" WHERE "id" = ANY($1::uuid[])',
    [jobIds],
  );
  return new Map(result.rows.map((row) => [row.id, {
    salaryMin: row.salaryMin === null ? null : Number(row.salaryMin),
    salaryMax: row.salaryMax === null ? null : Number(row.salaryMax),
  }]));
}

async function generateEmbeddingsWithQuotaRetry(texts: string[]): Promise<number[][]> {
  try {
    return await generateEmbeddings(texts, 'RETRIEVAL_DOCUMENT');
  } catch (error) {
    const status = error && typeof error === 'object' && 'status' in error ? error.status : null;
    if (status !== 429) throw error;
    await sleep(60_000);
    return generateEmbeddings(texts, 'RETRIEVAL_DOCUMENT');
  }
}

async function getQueryEmbedding(query: string): Promise<number[]> {
  const key = query.toLocaleLowerCase();
  const cached = queryEmbeddingCache.get(key);
  if (cached && cached.expiresAt > Date.now()) return cached.vector;
  if (cached) queryEmbeddingCache.delete(key);
  const [vector] = await generateEmbeddings([query], 'RETRIEVAL_QUERY');
  if (!vector) throw new Error('EMBEDDING_PROVIDER_RETURNED_NO_VECTOR');
  if (queryEmbeddingCache.size >= 256) queryEmbeddingCache.delete(queryEmbeddingCache.keys().next().value!);
  queryEmbeddingCache.set(key, { vector, expiresAt: Date.now() + 10 * 60_000 });
  return vector;
}

export async function searchVerifiedJobsFullText(query: string, limit = 10_000): Promise<Map<string, number>> {
  const normalized = query.trim().slice(0, 120);
  if (!normalized) return new Map();
  const safeLimit = Math.max(1, Math.min(10_000, Math.floor(limit)));
  const result = await pool.query<{ id: string; rank: number }>(
    `
      WITH search AS (
        SELECT websearch_to_tsquery('simple', $1) AS terms
      ), documents AS (
        SELECT
          j."id",
          (
            setweight(to_tsvector('simple', coalesce(j."title", '')), 'A') ||
            setweight(to_tsvector('simple', coalesce(c."name", '')), 'A') ||
            setweight(to_tsvector('simple', coalesce(j."description", '')), 'B') ||
            setweight(to_tsvector('simple', coalesce(j."location", '') || ' ' || coalesce(j."country", '')), 'C')
          ) AS document,
          search.terms
        FROM "Job" j
        LEFT JOIN "Company" c ON c."id" = j."companyId"
        CROSS JOIN search
        WHERE j."status" = 'active'
          AND j."lastVerifiedAt" >= now() - interval '7 days'
          AND (j."expiresAt" IS NULL OR j."expiresAt" > now())
      )
      SELECT id, ts_rank(document, terms)::float8 AS rank
      FROM documents
      WHERE document @@ terms
      ORDER BY rank DESC, id
      LIMIT $2
    `,
    [normalized, safeLimit],
  );
  return new Map(result.rows.map((row) => [row.id, Number(row.rank)]));
}

export async function searchVerifiedJobsHybrid(query: string, limit = 10_000): Promise<Map<string, number>> {
  const normalized = query.trim().slice(0, 120);
  if (!normalized) return new Map();
  if (!env.geminiApiKey) return searchVerifiedJobsFullText(normalized, limit);
  try {
    const queryVector = await getQueryEmbedding(normalized);
    const safeLimit = Math.max(1, Math.min(10_000, Math.floor(limit)));
    const result = await pool.query<{ id: string; score: number }>(
      `
        WITH search AS (
          SELECT websearch_to_tsquery('simple', $1) AS terms, $2::vector(1536) AS query_vector
        ), documents AS (
          SELECT j."id",
            (
              setweight(to_tsvector('simple', coalesce(j."title", '')), 'A') ||
              setweight(to_tsvector('simple', coalesce(c."name", '')), 'A') ||
              setweight(to_tsvector('simple', coalesce(j."description", '')), 'B') ||
              setweight(to_tsvector('simple', coalesce(j."location", '') || ' ' || coalesce(j."country", '')), 'C')
            ) AS document,
            search.terms,
            search.query_vector
          FROM "Job" j
          LEFT JOIN "Company" c ON c."id" = j."companyId"
          CROSS JOIN search
          WHERE j."status" = 'active'
            AND j."lastVerifiedAt" >= now() - interval '7 days'
            AND (j."expiresAt" IS NULL OR j."expiresAt" > now())
        ), text_results AS (
          SELECT id, ts_rank(document, terms)::float8 AS text_rank
          FROM documents WHERE document @@ terms
          ORDER BY text_rank DESC, id LIMIT 500
        ), vector_results AS (
          SELECT d.id, (1 - (e."vector" <=> d.query_vector))::float8 AS similarity
          FROM documents d
          JOIN "EmbeddingRecord" e ON e."sourceType" = 'job'
            AND e."sourceId" = d.id
            AND e."model" = $3
            AND e."dimensions" = $4
            AND e."vector" IS NOT NULL
          ORDER BY e."vector" <=> d.query_vector
          LIMIT 500
        ), ranked AS (
          SELECT COALESCE(t.id, v.id) AS id,
            v.similarity AS similarity,
            COALESCE(t.text_rank, 0) AS text_rank
          FROM text_results t
          FULL OUTER JOIN vector_results v USING (id)
        )
        SELECT id,
          CASE
            WHEN similarity IS NULL THEN 0.45 * (1 - exp(-5 * text_rank))
            WHEN text_rank = 0 THEN 0.55 * greatest(0, least(1, (similarity + 1) / 2))
            ELSE 0.55 * greatest(0, least(1, (similarity + 1) / 2)) + 0.45 * (1 - exp(-5 * text_rank))
          END AS score
        FROM ranked
        ORDER BY score DESC, id
        LIMIT $5
      `,
      [`${normalized}`, `[${queryVector.join(',')}]`, embeddingModelIdentity(), EMBEDDING_DIMENSIONS, safeLimit],
    );
    return new Map(result.rows.map((row) => [row.id, Number(row.score)]));
  } catch {
    // Search remains available during provider incidents or before embeddings are configured.
    return searchVerifiedJobsFullText(normalized, limit);
  }
}

export async function syncJobEmbeddings(maxJobs = 50): Promise<{ embedded: number; skipped: boolean }> {
  if (!env.geminiApiKey) return { embedded: 0, skipped: true };
  const model = embeddingModelIdentity();
  const safeLimit = Math.max(1, Math.min(500, Math.floor(maxJobs)));
  const candidates = await pool.query<{
    id: string; title: string; description: string; location: string | null; country: string | null;
    company_name: string | null; content_hash: string | null;
  }>(
    `
      SELECT j."id", j."title", j."description", j."location", j."country", c."name" AS company_name,
        e."contentHash" AS content_hash
      FROM "Job" j
      LEFT JOIN "Company" c ON c."id" = j."companyId"
      LEFT JOIN "EmbeddingRecord" e ON e."sourceType" = 'job' AND e."sourceId" = j."id" AND e."model" = $1
      WHERE j."status" = 'active'
        AND j."lastVerifiedAt" >= now() - interval '7 days'
        AND (j."expiresAt" IS NULL OR j."expiresAt" > now())
      ORDER BY e."createdAt" ASC NULLS FIRST, j."updatedAt" DESC
      LIMIT 10000
    `,
    [model],
  );
  const rows = candidates.rows.map((job) => {
    const text = [job.title, job.company_name, job.location, job.country, job.description]
      .filter(Boolean).join('\n').slice(0, 4_000);
    return { ...job, text, hash: createHash('sha256').update(text).digest('hex') };
  }).filter((job) => job.content_hash !== job.hash).slice(0, safeLimit);

  let embedded = 0;
  for (let offset = 0; offset < rows.length; offset += EMBEDDING_BATCH_SIZE) {
    if (offset > 0) await sleep(EMBEDDING_BATCH_INTERVAL_MS);
    const batch = rows.slice(offset, offset + EMBEDDING_BATCH_SIZE);
    const vectors = await generateEmbeddingsWithQuotaRetry(batch.map((job) => job.text));
    for (const [index, job] of batch.entries()) {
      const vector = vectors[index];
      if (!vector) throw new Error('EMBEDDING_PROVIDER_RETURNED_NO_VECTOR');
      await pool.query(
        `
          INSERT INTO "EmbeddingRecord" ("id", "userId", "sourceType", "sourceId", "model", "dimensions", "contentHash", "createdAt", "vector")
          VALUES ($1::uuid, NULL, 'job', $2::uuid, $3, $4, $5, now(), $6::vector(1536))
          ON CONFLICT ("sourceType", "sourceId", "model") DO UPDATE SET
            "dimensions" = EXCLUDED."dimensions",
            "contentHash" = EXCLUDED."contentHash",
            "createdAt" = now(),
            "vector" = EXCLUDED."vector"
        `,
        [randomUUID(), job.id, model, EMBEDDING_DIMENSIONS, job.hash, `[${vector.join(',')}]`],
      );
      embedded += 1;
    }
  }
  return { embedded, skipped: false };
}

export async function closeRawDatabase(): Promise<void> {
  await pool.end();
}

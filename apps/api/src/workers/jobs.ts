import 'dotenv/config';
import { Redis } from 'ioredis';
import { Worker } from 'bullmq';
import { env } from '../config/env.js';
import { ingestGreenhouseBoards } from '../integrations/jobs/greenhouse.js';
import { ingestRemoteOk } from '../integrations/jobs/remote-ok.js';
import { closeRawDatabase, syncJobEmbeddings } from '../prisma/raw-db.js';
import { closeJobIngestionQueue, getJobIngestionQueue, jobIngestionQueueName } from '../queues/job-ingestion.js';
import { db } from '../prisma/db.js';

if (!env.redisUrl) throw new Error('REDIS_URL is required to run the job ingestion worker');

const connection = new Redis(env.redisUrl, { maxRetriesPerRequest: null, enableReadyCheck: true });
const worker = new Worker<{ requestedAt?: string; source?: string }>(
  jobIngestionQueueName,
  async (job) => {
    const result = job.name === 'sync-greenhouse-boards'
      ? await ingestGreenhouseBoards(env.greenhouseBoardTokens)
      : [await ingestRemoteOk()];
    let embedded = 0;
    try {
      embedded = (await syncJobEmbeddings()).embedded;
    } catch (error) {
      console.warn('[job-ingestion-worker] embedding refresh deferred', {
        errorType: error instanceof Error ? error.name : 'UnknownError',
      });
    }
    console.info('[job-ingestion-worker] sync completed', {
      runId: job.id,
      sources: result.length,
      fetched: result.reduce((count, board) => count + board.fetched, 0),
      inserted: result.reduce((count, board) => count + board.inserted, 0),
      updated: result.reduce((count, board) => count + board.updated, 0),
      closed: result.reduce((count, board) => count + board.closed, 0),
      embedded,
    });
  },
  { connection, concurrency: 1, limiter: { max: 1, duration: 60_000 } },
);

worker.on('failed', (job, error) => {
  if (!job) return;
  console.error('[job-ingestion-worker] sync failed', {
    runId: job.id,
    attemptsMade: job.attemptsMade,
    errorType: error instanceof Error ? error.message : 'UnknownError',
  });
});
worker.on('error', (error) => console.error('[job-ingestion-worker] worker connection error', { errorType: error.name }));

const queue = getJobIngestionQueue();
await queue.upsertJobScheduler(
  'remoteok-six-hour-sync',
  { every: 6 * 60 * 60 * 1_000 },
  { name: 'sync-remoteok', data: { source: 'remoteok' }, opts: { attempts: 3, backoff: { type: 'exponential', delay: 60_000 } } },
);
await queue.add('sync-remoteok', { requestedAt: new Date().toISOString(), source: 'remoteok' }, { jobId: 'remoteok-initial-sync' });
if (env.greenhouseBoardTokens.length > 0) {
  await queue.upsertJobScheduler(
    'greenhouse-hourly-sync',
    { every: 60 * 60 * 1_000 },
    { name: 'sync-greenhouse-boards', data: {}, opts: { attempts: 3, backoff: { type: 'exponential', delay: 30_000 } } },
  );
  await queue.add('sync-greenhouse-boards', { requestedAt: new Date().toISOString() }, { jobId: 'greenhouse-initial-sync' });
} else {
  await queue.removeJobScheduler('greenhouse-hourly-sync');
  console.info('[job-ingestion-worker] no Greenhouse boards configured; public Remote OK feed remains enabled');
}
console.info('[job-ingestion-worker] listening', { queue: jobIngestionQueueName, greenhouseBoards: env.greenhouseBoardTokens.length, remoteOkSchedule: '6 hours' });

let stopping = false;
async function shutdown(signal: string) {
  if (stopping) return;
  stopping = true;
  console.info('[job-ingestion-worker] shutting down', { signal });
  await worker.close();
  await connection.quit().catch(() => undefined);
  await closeJobIngestionQueue();
  await closeRawDatabase();
  await db.close();
}

process.once('SIGINT', () => void shutdown('SIGINT'));
process.once('SIGTERM', () => void shutdown('SIGTERM'));

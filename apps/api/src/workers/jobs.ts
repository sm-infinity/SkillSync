import 'dotenv/config';
import { Redis } from 'ioredis';
import { Worker } from 'bullmq';
import { env } from '../config/env.js';
import { ingestGreenhouseBoards } from '../integrations/jobs/greenhouse.js';
import { ingestRemoteOk } from '../integrations/jobs/remote-ok.js';
import { closeRawDatabase, syncJobEmbeddings } from '../prisma/raw-db.js';
import { closeJobIngestionQueue, getJobIngestionQueue, jobIngestionQueueName } from '../queues/job-ingestion.js';
import { db } from '../prisma/db.js';
import { logEvent } from '../lib/logger.js';

if (!env.redisUrl) throw new Error('REDIS_URL is required to run the job ingestion worker');

const connection = new Redis(env.redisUrl, { maxRetriesPerRequest: null, enableReadyCheck: true });
const worker = new Worker<{ requestedAt?: string; source?: string }>(
  jobIngestionQueueName,
  async (job) => {
    const startedAt = performance.now();
    const result = job.name === 'sync-greenhouse-boards'
      ? await ingestGreenhouseBoards(env.greenhouseBoardTokens)
      : [await ingestRemoteOk()];
    let embedded = 0;
    try {
      embedded = (await syncJobEmbeddings()).embedded;
    } catch (error) {
      logEvent('warn', 'job_ingestion.embedding_refresh_deferred', {
        errorType: error instanceof Error ? error.name : 'UnknownError',
      });
    }
    logEvent('info', 'job_ingestion.sync_completed', {
      runId: job.id,
      sources: result.length,
      fetched: result.reduce((count, board) => count + board.fetched, 0),
      inserted: result.reduce((count, board) => count + board.inserted, 0),
      updated: result.reduce((count, board) => count + board.updated, 0),
      closed: result.reduce((count, board) => count + board.closed, 0),
      embedded,
      durationMs: Math.round((performance.now() - startedAt) * 100) / 100,
    });
  },
  { connection, concurrency: 1, limiter: { max: 1, duration: 60_000 } },
);

worker.on('failed', (job, error) => {
  if (!job) return;
  logEvent('error', 'job_ingestion.sync_failed', {
    runId: job.id,
    attemptsMade: job.attemptsMade,
    ...(job.processedOn ? { durationMs: Math.max(0, Date.now() - job.processedOn) } : {}),
    errorType: error instanceof Error ? error.message : 'UnknownError',
  });
});
worker.on('error', (error) => logEvent('error', 'job_ingestion.worker_connection_error', { errorType: error.name }));

const queue = getJobIngestionQueue();
async function logQueueDepth() {
  try {
    const counts = await queue.getJobCounts('waiting', 'active', 'delayed', 'failed');
    logEvent('info', 'job_ingestion.queue.depth', counts);
  } catch (error) {
    logEvent('warn', 'job_ingestion.queue.depth_unavailable', { errorType: error instanceof Error ? error.name : 'UnknownError' });
  }
}
const queueMetricsTimer = setInterval(() => void logQueueDepth(), 60_000);
void logQueueDepth();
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
  logEvent('info', 'job_ingestion.greenhouse_not_configured', { remoteOkEnabled: true });
}
logEvent('info', 'job_ingestion.worker_listening', { queue: jobIngestionQueueName, greenhouseBoards: env.greenhouseBoardTokens.length, remoteOkSchedule: '6 hours' });

let stopping = false;
async function shutdown(signal: string) {
  if (stopping) return;
  stopping = true;
  clearInterval(queueMetricsTimer);
  logEvent('info', 'job_ingestion.shutdown_started', { signal });
  await worker.close();
  await connection.quit().catch(() => undefined);
  await closeJobIngestionQueue();
  await closeRawDatabase();
  await db.close();
}

process.once('SIGINT', () => void shutdown('SIGINT'));
process.once('SIGTERM', () => void shutdown('SIGTERM'));

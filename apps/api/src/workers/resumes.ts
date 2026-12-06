import 'dotenv/config';
import { Redis } from 'ioredis';
import { Worker } from 'bullmq';
import { env } from '../config/env.js';
import { closeResumeQueue, resumeQueueName } from '../queues/resume-processing.js';
import { failResumeProcessing, processResume } from '../modules/resumes/service.js';
import { db } from '../prisma/db.js';

if (!env.redisUrl) throw new Error('REDIS_URL is required to run the resume worker');

const connection = new Redis(env.redisUrl, { maxRetriesPerRequest: null, enableReadyCheck: true });
const worker = new Worker<{ processingId: string; resumeId: string; versionId: string }>(
  resumeQueueName,
  async (job) => {
    try {
      const summary = await processResume(job.data);
      console.info('[resume-worker] completed', { processingId: job.data.processingId, ...summary });
    } catch (error) {
      const exhausted = job.attemptsMade + 1 >= (job.opts.attempts ?? 1);
      const code = error && typeof error === 'object' && 'code' in error && typeof error.code === 'string'
        ? error.code
        : 'PROCESSING_FAILED';
      await failResumeProcessing(job.data, code, exhausted);
      throw error;
    }
  },
  { connection, concurrency: 2, limiter: { max: 10, duration: 60_000 } },
);

worker.on('failed', async (job, error) => {
  if (!job) return;
  const exhausted = job.attemptsMade >= (job.opts.attempts ?? 1);
  console.error('[resume-worker] job failed', {
    processingId: job.data.processingId,
    attemptsMade: job.attemptsMade,
    exhausted,
    errorType: error instanceof Error ? error.name : 'UnknownError',
  });
});

worker.on('error', (error) => {
  console.error('[resume-worker] worker connection error', { errorType: error.name });
});

let stopping = false;
async function shutdown(signal: string) {
  if (stopping) return;
  stopping = true;
  console.info('[resume-worker] shutting down', { signal });
  await worker.close();
  await connection.quit().catch(() => undefined);
  await closeResumeQueue();
  await db.close();
}

process.once('SIGINT', () => void shutdown('SIGINT'));
process.once('SIGTERM', () => void shutdown('SIGTERM'));
console.info('[resume-worker] listening', { queue: resumeQueueName, concurrency: 2 });

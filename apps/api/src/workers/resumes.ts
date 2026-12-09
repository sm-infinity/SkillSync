import 'dotenv/config';
import { Redis } from 'ioredis';
import { Worker } from 'bullmq';
import { env } from '../config/env.js';
import { closeResumeQueue, getResumeQueue, resumeQueueName } from '../queues/resume-processing.js';
import { failResumeProcessing, processResume } from '../modules/resumes/service.js';
import { db } from '../prisma/db.js';
import { logEvent } from '../lib/logger.js';

if (!env.redisUrl) throw new Error('REDIS_URL is required to run the resume worker');

const connection = new Redis(env.redisUrl, { maxRetriesPerRequest: null, enableReadyCheck: true });
const worker = new Worker<{ processingId: string; resumeId: string; versionId: string }>(
  resumeQueueName,
  async (job) => {
    const startedAt = performance.now();
    try {
      const summary = await processResume(job.data);
      logEvent('info', 'resume.worker.completed', {
        processingId: job.data.processingId,
        durationMs: Math.round((performance.now() - startedAt) * 100) / 100,
        ...summary,
      });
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
const queue = getResumeQueue();
async function logQueueDepth() {
  try {
    const counts = await queue.getJobCounts('waiting', 'active', 'delayed', 'failed');
    logEvent('info', 'resume.queue.depth', counts);
  } catch (error) {
    logEvent('warn', 'resume.queue.depth_unavailable', { errorType: error instanceof Error ? error.name : 'UnknownError' });
  }
}
const queueMetricsTimer = setInterval(() => void logQueueDepth(), 60_000);
void logQueueDepth();

worker.on('failed', async (job, error) => {
  if (!job) return;
  const exhausted = job.attemptsMade >= (job.opts.attempts ?? 1);
  logEvent('error', 'resume.worker.job_failed', {
    processingId: job.data.processingId,
    attemptsMade: job.attemptsMade,
    exhausted,
    ...(job.processedOn ? { durationMs: Math.max(0, Date.now() - job.processedOn) } : {}),
    errorType: error instanceof Error ? error.name : 'UnknownError',
  });
});

worker.on('error', (error) => {
  logEvent('error', 'resume.worker.connection_error', { errorType: error.name });
});

let stopping = false;
async function shutdown(signal: string) {
  if (stopping) return;
  stopping = true;
  clearInterval(queueMetricsTimer);
  logEvent('info', 'resume.worker.shutdown_started', { signal });
  await worker.close();
  await connection.quit().catch(() => undefined);
  await closeResumeQueue();
  await db.close();
}

process.once('SIGINT', () => void shutdown('SIGINT'));
process.once('SIGTERM', () => void shutdown('SIGTERM'));
logEvent('info', 'resume.worker.listening', { queue: resumeQueueName, concurrency: 2 });

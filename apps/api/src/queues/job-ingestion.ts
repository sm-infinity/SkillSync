import { Queue } from 'bullmq';
import { Redis } from 'ioredis';
import { env } from '../config/env.js';
import { HttpError } from '../lib/http.js';
import { logEvent } from '../lib/logger.js';

export const jobIngestionQueueName = 'job-ingestion';
let queue: Queue | undefined;

export function getJobIngestionQueue(): Queue {
  if (!env.redisUrl) throw new HttpError(503, 'QUEUE_NOT_CONFIGURED', 'Job ingestion is not available until Redis is configured');
  if (!queue) {
    queue = new Queue(jobIngestionQueueName, {
      connection: new Redis(env.redisUrl, { maxRetriesPerRequest: 1, connectTimeout: 3_000, enableReadyCheck: true }),
      defaultJobOptions: {
        attempts: 3,
        backoff: { type: 'exponential', delay: 30_000 },
        removeOnComplete: { age: 86_400, count: 500 },
        removeOnFail: { age: 604_800, count: 2_000 },
      },
    });
    queue.on('error', (error) => logEvent('error', 'job_ingestion.queue.connection_error', { errorType: error.name }));
  }
  return queue;
}

export async function closeJobIngestionQueue(): Promise<void> {
  await queue?.close();
  queue = undefined;
}

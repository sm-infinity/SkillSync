import { Redis } from 'ioredis';
import { Queue } from 'bullmq';
import { env } from '../config/env.js';
import { HttpError } from '../lib/http.js';
import { logEvent } from '../lib/logger.js';

export const resumeQueueName = 'resume-processing';
let queue: Queue | undefined;

export function getResumeQueue(): Queue {
  if (!env.redisUrl) throw new HttpError(503, 'QUEUE_NOT_CONFIGURED', 'Resume processing is not available until Redis is configured');
  if (!queue) {
    queue = new Queue(resumeQueueName, {
      connection: new Redis(env.redisUrl, { maxRetriesPerRequest: 1, connectTimeout: 3_000, enableReadyCheck: true }),
      defaultJobOptions: {
        attempts: 3,
        backoff: { type: 'exponential', delay: 2_000 },
        removeOnComplete: { age: 86_400, count: 1_000 },
        removeOnFail: { age: 604_800, count: 5_000 },
      },
    });
    queue.on('error', (error) => {
      logEvent('error', 'resume.queue.connection_error', { errorType: error.name });
    });
  }
  return queue;
}

export async function closeResumeQueue(): Promise<void> {
  await queue?.close();
  queue = undefined;
}

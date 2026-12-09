import { Redis } from 'ioredis';
import { env } from '../config/env.js';
import { logEvent } from '../lib/logger.js';

let connection: Redis | undefined;

function getConnection(): Redis | undefined {
  if (!env.redisUrl) return undefined;
  if (!connection) {
    connection = new Redis(env.redisUrl, {
      lazyConnect: true,
      connectTimeout: 2_000,
      commandTimeout: 2_000,
      maxRetriesPerRequest: 1,
      enableReadyCheck: true,
      retryStrategy: () => null,
    });
    connection.on('error', (error) => {
      logEvent('warn', 'api.readiness.redis_connection_error', { errorType: error.name });
    });
  }
  return connection;
}

export async function checkRedisReadiness(): Promise<'ready' | 'not_configured' | 'unavailable'> {
  const redis = getConnection();
  if (!redis) return 'not_configured';
  try {
    return await redis.ping() === 'PONG' ? 'ready' : 'unavailable';
  } catch (error) {
    if (connection === redis) connection = undefined;
    redis.disconnect();
    logEvent('error', 'api.readiness.redis_failed', {
      errorType: error instanceof Error ? error.name : 'UnknownError',
      ...(error && typeof error === 'object' && 'code' in error && typeof error.code === 'string' ? { errorCode: error.code } : {}),
    });
    return 'unavailable';
  }
}

export async function closeRedisHealthConnection(): Promise<void> {
  if (!connection) return;
  const client = connection;
  connection = undefined;
  if (client.status === 'ready') await client.quit().catch(() => client.disconnect());
  else client.disconnect();
}

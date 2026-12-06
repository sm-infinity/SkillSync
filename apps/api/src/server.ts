import 'dotenv/config';
import * as Sentry from '@sentry/node';

Sentry.init({
  dsn: process.env.SENTRY_DSN,
  environment: process.env.SENTRY_ENVIRONMENT ?? process.env.NODE_ENV ?? 'development',
  tracesSampleRate: process.env.NODE_ENV === 'production' ? 0.1 : 1,
  dataCollection: {
    userInfo: false,
    cookies: false,
    httpHeaders: false,
    httpBodies: [],
    urlQueryParams: false,
    genAI: { inputs: false, outputs: false },
    databaseQueryData: false,
  },
  integrations: [Sentry.expressIntegration({ shouldHandleError: false })],
});

// Initialize Sentry before importing Express so its request instrumentation is installed first.
const [{ app }, { env }, { db }, { closeResumeQueue }, { closeRawDatabase }, { closePrivacyDatabase }] = await Promise.all([
  import('../app.js'),
  import('./config/env.js'),
  import('./prisma/db.js'),
  import('./queues/resume-processing.js'),
  import('./prisma/raw-db.js'),
  import('./modules/privacy/service.js'),
]);

const server = app.listen(env.port, '0.0.0.0', () => {
  console.log(`[api] listening on port ${env.port} (${env.nodeEnv})`);
});
server.headersTimeout = 10_000;
server.requestTimeout = 15_000;
server.keepAliveTimeout = 5_000;

let stopping = false;
async function shutdown(signal: string): Promise<void> {
  if (stopping) return;
  stopping = true;
  console.log(`[api] received ${signal}; shutting down`);
  const timeout = setTimeout(() => {
    server.closeAllConnections();
    process.exitCode = 1;
  }, 10_000);
  timeout.unref();
  server.close((error) => {
    void Promise.all([db.close(), closeResumeQueue(), closeRawDatabase(), closePrivacyDatabase()]).finally(() => {
      void Sentry.close(2_000).finally(() => {
        clearTimeout(timeout);
        if (error) {
          console.error('[api] shutdown failed', { errorType: error.name });
          process.exitCode = 1;
        }
      });
    });
  });
}

process.once('SIGINT', () => void shutdown('SIGINT'));
process.once('SIGTERM', () => void shutdown('SIGTERM'));

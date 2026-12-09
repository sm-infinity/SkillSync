# Troubleshooting

## API returns `503` from `/ready`

The route checks PostgreSQL and Redis when `REDIS_URL` is configured. Confirm both services are running, URLs resolve from the API's network namespace, and credentials/firewall rules allow connections. Compose services use `postgres` and `redis` hostnames; processes running directly on the host use `localhost`. `/health` checks only that the API process is alive.

## Prisma cannot connect or migration status differs

Use `DATABASE_URL` for runtime and `DATABASE_URL_UNPOOLED` (or `DIRECT_DATABASE_URL`) for Prisma CLI. Confirm both point to the same database. Ensure PostgreSQL has pgvector and inspect pending SQL before applying it. Follow the [database and migration guide](../apps/api/README.md#database-changes); do not use schema reset commands on shared data.

## Sign-in succeeds but API calls fail

Make sure web and API use keys from the same Clerk application. Add the web origin to `CLERK_AUTHORIZED_PARTIES` and Clerk's allowed origins. Check that `NEXT_PUBLIC_API_URL` points to the API and browser network tools show the expected API request. Never solve a key mismatch by exposing `CLERK_SECRET_KEY` in the web app.

## Resume upload or analysis fails

Check private bucket credentials, endpoint, region, bucket name, bucket CORS origins, and the browser's direct upload response. For analysis, verify Redis, resume worker, Python health endpoint, matching `PYTHON_SERVICE_SECRET`, and the Python `STORAGE_ALLOWED_HOSTS` entry. Signed storage URLs must use HTTPS and the configured endpoint host. Check the API and worker JSON events by request/trace ID; do not include signed URLs or resume text in support logs.

## Job search has no results

The UI returns an empty state when there are no active listings verified recently. Confirm the job ingestion worker can reach its configured sources and database. Greenhouse synchronization needs valid public board slugs. Embeddings are an enhancement; full-text search remains available if the embedding provider is unavailable.

## Voice interview does not connect or transcript is absent

Verify LiveKit URL/key/secret and that the agent is running with the expected `LIVEKIT_AGENT_NAME`. Transcript sync is available only when the candidate opted in and the API callback URL and matching `INTERVIEW_AGENT_CALLBACK_SECRET` are configured in API and agent environments. No transcript is expected without that opt-in.

## Windows development build emits cache rename `EPERM`

If the build completes successfully but reports a Next.js cache rename warning, close processes that are holding files under `.next`, then retry the build. A failed build should be diagnosed from its final exit status and first compile/type error rather than the cache warning alone.

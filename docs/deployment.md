# Deployment guide

The repository provides build artifacts and service boundaries, but does not select a production host or deploy automatically. Run the web app on a Next.js-compatible platform, the API in its Node.js 24 container, PostgreSQL with pgvector, Redis, and separately managed worker processes. Run the Python document service privately; expose it only to the resume worker. Run the LiveKit agent as a separate worker when voice interviews are enabled.

## Configure services

1. Provision PostgreSQL with the `vector` extension, Redis, private S3-compatible storage, and the external services needed for enabled features.
2. Configure production values from the [environment guide](environment-configuration.md) in the hosting platform's secret manager. Use separate credentials and databases from development. Set `TRUST_PROXY_HOPS` to the actual trusted proxy count.
3. Set the web API URL and Clerk publishable key. Configure the API Clerk keys, exact authorized web origins, `WEB_URL`, and storage CORS origins.
4. Build the API image from the repository root with `docker build -f apps/api/Dockerfile .`. Build the Python service from `apps/ai-service` and the agent from the repository root using its Dockerfile. Build the web app from `apps/web` with Bun workspace dependencies available.

## Release order

1. Back up PostgreSQL and confirm object-store backup coverage before a schema release.
2. Run `bun install --frozen-lockfile`, workspace type checks, and builds in CI. Review migration SQL and apply `bunx prisma7 migrate deploy` from `apps/api` using the direct connection URL.
3. Deploy the private Python service and workers; wait for health checks. Start API instances and confirm `/health` and `/ready`.
4. Start optional job ingestion and LiveKit workers. Check Redis queue health, storage upload/download, Sentry reporting, and a signed-in account flow before routing users.
5. Deploy the web client and verify the configured production API and Clerk origins.

The API Docker image contains Node-compatible compiled output. Supply all runtime configuration at deployment; do not bake secrets into images. Compose is intended for local dependencies and worker wiring, not as a complete hosted production topology. Review [operations and recovery](operations.md) for backup, restore, and service recovery procedures.

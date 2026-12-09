# Local development setup

## Requirements

- Bun 1.3.14 and Node.js 24 or newer
- Docker Compose for local PostgreSQL and Redis
- PostgreSQL 18 with the `vector` extension (the provided Compose service uses `pgvector/pgvector:pg18`)
- Clerk development keys for sign-in

Optional features need their own credentials: an S3-compatible bucket for resume files, an LLM provider for generated features, LiveKit for voice interviews, and Python dependencies for resume extraction.

## Install and configure

From the repository root:

```sh
bun install
Copy-Item apps/api/.env.example apps/api/.env
Copy-Item apps/web/.env.example apps/web/.env.local
Copy-Item apps/agent/.env.example apps/agent/.env
Copy-Item apps/ai-service/.env.example apps/ai-service/.env
docker compose up -d postgres redis
```

On macOS/Linux, replace `Copy-Item` with `cp`. Configure the Clerk values in both API and web environments for the same Clerk application. The API's local database URLs in the example target the Compose PostgreSQL service. Set a long random internal secret for `PYTHON_SERVICE_SECRET` in API and Python environments; configure an allowed storage hostname if enabling resume extraction. For voice transcript sync, set the callback secret identically in API and agent environments. Keep `.env*` files local.

Initialize the API database and generate its Prisma client from `apps/api`:

```sh
bun run prisma7:generate
bunx prisma7 migrate deploy
bun run seed:skills
```

The development database URL has a local-only password. Never reuse it outside local development. Migration details and connection roles are documented in the [API database guide](../apps/api/README.md#database-changes).

## Start services

At the repository root, `bun dev` starts the web app, API, and local LiveKit agent. The API uses port 4000 and web uses port 3000. For resume extraction, build/start the private Python service and resume worker with `docker compose up -d --build ai-service resume-worker`. Enable optional job ingestion with `docker compose --profile job-ingestion up -d --build job-ingestion-worker`.

Check `http://localhost:4000/health` for API process liveness and `http://localhost:4000/ready` for database and configured Redis readiness. See [environment configuration](environment-configuration.md) before enabling integrations.

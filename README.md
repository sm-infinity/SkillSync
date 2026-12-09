# SkillSync

SkillSync is a Bun-managed Turborepo workspace for a career preparation platform. The current implementation includes a Next.js candidate app, an Express API backed by Prisma ORM 7 and PostgreSQL, a LiveKit interview agent, Clerk authentication, S3-compatible private object storage for resume uploads, and Sentry instrumentation.

## Workspace

- `apps/web` — Next.js App Router interface
- `apps/api` — Express API, Prisma 7 schema/client, domain services and migrations
- `apps/agent` — LiveKit Agents worker for local real-time interview sessions
- `packages/ui` — shared UI package

See the [documentation index](docs/README.md) for architecture, local setup, environment configuration, migrations, service guides, deployment, troubleshooting, and security notes.

## Local development

Use Bun 1.3.14 and Node.js 24 or newer. Follow the [local setup guide](docs/local-setup.md), copy the relevant `.env.example` files, and configure service credentials locally; never commit `.env` files.

```sh
bun install
docker compose up -d postgres redis
```

Start the API, web app and LiveKit agent together:

```sh
bun dev
```

The API defaults to port `4000`; the web app uses port `3000`. The LiveKit agent reads its LiveKit credentials from `apps/agent/.env`; transcript sync also needs a shared callback secret. See [API setup and current API surface](apps/api/README.md) for database and storage configuration. For resume processing, configure the Python service secret and storage endpoint in `apps/api/.env`, then copy `apps/ai-service/.env.example` to `apps/ai-service/.env` and set only the service secret and storage host there. Run `docker compose up -d ai-service resume-worker`.

Useful workspace checks:

```sh
bun run check-types
bun run build
```

See [the operations runbook](docs/operations.md) for PostgreSQL backup and restore guidance and service recovery order.

## Database

The API uses Prisma ORM 7 stable for all model queries and migrations. Runtime queries use the pooled `DATABASE_URL`; Prisma CLI migrations use `DATABASE_URL_UNPOOLED` (or `DIRECT_DATABASE_URL` as a fallback). Private resume files use an S3-compatible object store. See [API database notes](apps/api/README.md) before planning or applying a schema change.

The configured development database has the expanded contract applied and the curated starter skill taxonomy seeded. The old `User` and `Post` tables were removed during that migration; the new `User` table is part of the expanded schema.

## Current integration boundaries

Clerk protects API routes and provisions internal users. Profile and onboarding records, resume metadata, saved jobs, applications, roadmaps and interview sessions are persisted in PostgreSQL. Resume binaries use presigned S3-compatible URLs. A provider-independent structured-output gateway supports OpenAI, Gemini, Anthropic and OpenRouter; Gemini remains the default until `LLM_PROVIDER` is changed. LiveKit provides voice-room connectivity.

Job discovery ingests Remote OK's public feed every six hours and ranks companies against candidate profile, confirmed resume skills, preferences, and completed interview focus areas. Search combines PostgreSQL full-text ranking with pgvector semantic retrieval. Optional Greenhouse boards can be added through public board slugs for hourly ingestion. Listing pages attribute their source and link to the original posting; structured job-skill requirements are only available when source data provides them. Start the public-feed worker with `docker compose --profile job-ingestion up -d --build job-ingestion-worker` (or `bun run worker:jobs` from `apps/api`). Resume extraction runs through BullMQ and the private FastAPI document service; consent-gated profile extraction supports candidate correction and confirmation, and consent-gated AI quality feedback is available after extraction. Root `bun dev` starts the local LiveKit worker; production deployments need to run that worker as a separate service. Interview evaluation supports written responses and spoken answers when transcript storage was explicitly enabled for that session.

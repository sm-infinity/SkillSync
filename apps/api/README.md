# SkillSync API

The API is a Node.js 24 and Express 5 service in the Bun-managed workspace. Clerk protects authenticated routes. Prisma ORM 7 stable is the only active ORM for PostgreSQL model reads, writes and migrations.

## Local setup

From the repository root:

```bash
bun install
docker compose up -d postgres redis
cp apps/api/.env.example apps/api/.env
```

Set `CLERK_SECRET_KEY`, the matching `CLERK_PUBLISHABLE_KEY`, and `CLERK_AUTHORIZED_PARTIES` in `apps/api/.env`. The configured Clerk instance must also be used by the web application. `DATABASE_URL` is the pooled PostgreSQL URL used by API requests. `DATABASE_URL_UNPOOLED` is the direct URL used by Prisma CLI commands and migrations; it falls back to `DIRECT_DATABASE_URL` and then `DATABASE_URL` when omitted.

Resume uploads use Neon Object Storage through its S3-compatible API. Set `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_ENDPOINT_URL_S3`, `AWS_REGION`, and `NEON_STORAGE_BUCKET` for a private bucket on the matching Neon branch. Before its first upload, the API checks the bucket's CORS policy and adds browser methods/headers for `WEB_URL` if needed. Set `STORAGE_CORS_ALLOWED_ORIGINS` when more than one web origin is used. The storage credential must be allowed to read and update bucket CORS. The API returns short-lived upload and download URLs and never sends storage credentials to the browser.

From `apps/api`, generate the Prisma 7 client and start the API:

```bash
bun run prisma7:generate
bun run dev
```

The API listens on `http://localhost:4000`. `GET /health` is a process liveness check. `GET /ready` checks PostgreSQL and returns `503` until the schema has been applied. API responses use `{ success, data }` on success and `{ success: false, error: { code, message } }` for failures.

## Database changes

The source of truth is `prisma/schema.prisma`; `prisma7 generate` creates the client in `generated/prisma`. All API domain modules, workers and scripts use this Prisma 7 client. The PostgreSQL driver's `pg` adapter is required by Prisma 7 and receives `DATABASE_URL` at runtime.

Prisma 7 migrations use `prisma7.config.ts` and the direct `DATABASE_URL_UNPOOLED` connection. Review migration SQL before applying it:

```bash
bunx prisma7 migrate status
bunx prisma7 migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script
bunx prisma7 migrate deploy
```

The existing development database already contained the expanded tables before Prisma 7 migration history was initialized. Its baseline migration is recorded as applied without re-running table creation; a follow-up migration reconciles reviewed Prisma 7 defaults and constraints. For a fresh local PostgreSQL database, run `bunx prisma7 migrate deploy`, then `bun run seed:skills` to add the curated skill catalog. Do not use `db push` or reset/drop commands on a shared database.

## API surface currently implemented

- `GET /api/v1/health`
- `GET /api/v1/skills?q=...`, `GET/PUT /api/v1/skills/me`, and `GET /api/v1/skills/gaps?targetRole=...`
- `GET /api/v1/auth/me`
- `GET/PATCH /api/v1/users/me`
- `GET/PATCH /api/v1/profile`
- `GET /api/v1/profile/completion`
- `GET/PUT /api/v1/onboarding`
- `POST /api/v1/onboarding/complete`
- `GET/POST /api/v1/education` and `PATCH/DELETE /api/v1/education/:id`
- `GET/POST /api/v1/experience` and `PATCH/DELETE /api/v1/experience/:id`
- `GET/POST /api/v1/projects` and `PATCH/DELETE /api/v1/projects/:id`
- `GET /api/v1/jobs` with optional `q`, `company`, `location`, `arrangement`, `employmentType`, `salaryMin`, and `salaryMax` filters; `GET /api/v1/jobs/:id` for a verified active listing
- `GET /api/v1/jobs/:id/match` for a versioned candidate-specific relevance explanation and `GET /api/v1/companies/recommended` for grouped company recommendations
- `GET /api/v1/saved-jobs`, `POST /api/v1/jobs/:id/save`, and `DELETE /api/v1/jobs/:id/save`
- `GET/POST /api/v1/applications`, `PATCH/DELETE /api/v1/applications/:id`, `POST /api/v1/applications/:id/notes`, and `DELETE /api/v1/applications/:id/notes/:noteId`
- `GET /api/v1/dashboard/overview`
- `GET /api/v1/llm/config` for the configured provider/model routes used by consent disclosures
- `GET /api/v1/roadmaps`, `POST /api/v1/roadmaps/generate`, and `PATCH /api/v1/roadmaps/:roadmapId/tasks/:taskId`
- `GET/POST /api/v1/interviews`, `GET /api/v1/interviews/:sessionId`, plus start, answer, voice, complete and abandon actions
- `GET /api/v1/resumes`, `POST /api/v1/resumes/upload-url`, `POST /api/v1/resumes/confirm-upload`, `GET /api/v1/resumes/:id/download`, and `DELETE /api/v1/resumes/:id`
- `POST /api/v1/resumes/:id/analyze`, processing status and analysis reads, consent-gated profile extraction, candidate confirmation/dismissal of extracted entities, consent withdrawal, and consent-gated resume quality feedback
- `GET /api/v1/privacy/export` downloads an account-scoped JSON export; `DELETE /api/v1/privacy/account` permanently deletes the signed-in Clerk identity and SkillSync records after the caller sends `{ "confirmation": "DELETE" }`

OpenAPI 3.1 is served as JSON at `GET /openapi.json`. The document describes the current API routes, Clerk bearer authentication for candidate routes, request models, and the standard success/error envelopes.

The privacy export includes profile and activity records plus 15-minute presigned download links for active resume files. Account deletion removes pending and retained resume queue jobs, private resume objects, account-linked AI usage and audit records, the Clerk identity, and the relational user row (whose owned records cascade). If a resume job is actively processing or an external cleanup step fails, deletion stops with an error so the user can retry; storage deletion may have partially completed if Clerk is unavailable.

The onboarding endpoints persist profile, education, and job-preference data in a transaction. Requests require a Clerk session token. The API synchronizes a candidate's internal user record from Clerk and checks record ownership through the authenticated user's internal ID. Education, experience, and project operations scope every read, update, and delete by that internal user ID.

Job discovery reads only active listings verified within the last seven days. The worker imports the public Remote OK JSON feed every six hours, as its [API guidance](https://remoteok.com/faq) requests source attribution and direct links to original postings; listings show “Remote OK” beside the verified date and link to the source post. Configure and start the worker with `bun run worker:jobs` from `apps/api` or `docker compose --profile job-ingestion up -d --build job-ingestion-worker`. Optional Greenhouse boards are synchronized hourly using public board slugs in `GREENHOUSE_BOARD_TOKENS=board-a,board-b`; the adapter normalizes descriptions, tracks provenance and ingestion runs, deduplicates by source and external job ID, and closes missing listings only after a complete successful upstream response. Greenhouse's official API documents public GET access to the board and its published jobs [here](https://docs.greenhouse.io/job-board). Saved jobs and application status changes are scoped to the authenticated candidate; status changes are recorded in the application event history. The tracker returns each candidate's event history and notes, and dashboard application-stage counts are derived from that candidate's persisted applications.

Job search combines PostgreSQL full-text ranking with cosine-distance retrieval in pgvector. Job vectors are derived only from public job title, company, location, and description text; an ingestion run embeds up to 50 changed listings per pass using Gemini `gemini-embedding-001` at 1,536 dimensions, with five-item requests spaced 20 seconds apart to stay within free-tier token quotas. Search falls back to full-text ranking while Gemini is unavailable or before a listing has an embedding. The vector extension and nullable `EmbeddingRecord.vector` column are managed by the `job-vector-search` Prisma migration. No approximate index is created while the catalog is small.

Company recommendations rank available verified listings against the candidate's preferred roles and locations, confirmed skills, work preferences, experience titles, and completed interview targets/focus areas. The deterministic `company-relevance-v1` score uses role title overlap (45%), mentions of confirmed skills/focus areas in listing text (35%), location (10%), work arrangement (5%), and employment type (5%); unavailable signals are excluded and remaining weights are renormalized. A skill mention is not represented as an employer requirement. Detailed per-job matches are stored with algorithm version, component scores, evidence, and explanations when requested. Recommendations return an explicit empty-state message when the candidate or listing data is insufficient.

The idempotent `seed:skills` command inserts the curated starter taxonomy and aliases. Skill profile edits replace only candidate-declared skills. Extracted, assessed and verified records are retained. Skill gap comparisons use required `JobSkill` records attached to matching active job titles; they do not infer or fabricate job requirements. If listings or structured requirements are missing, the API returns an explicit empty-state message.

Resume metadata is ownership-scoped and stored in PostgreSQL; binaries are stored in a private Neon bucket. Upload confirmation checks the uploaded object's size, MIME metadata and file signature, then creates a durable BullMQ processing record. The resume worker downloads a short-lived signed URL, calls the private FastAPI service for bounded PDF/DOCX extraction and OCR fallback, stores page text and provenance in `ResumeSection`, and exposes processing status and extracted text through authenticated routes. Retry and failure state is retained in PostgreSQL. AI quality feedback and profile extraction are separate explicit-consent actions. Profile extraction stores evidence-backed candidates without changing the profile; the candidate can edit, confirm, or dismiss each item. Confirmation writes profile, experience, education and skill records; withdrawing extraction consent removes unconfirmed suggestions while preserving candidate-confirmed profile data.

Start the private extraction service and worker after configuring `PYTHON_SERVICE_URL`, `PYTHON_SERVICE_SECRET`, `REDIS_URL`, and Neon storage values in `apps/api/.env`. Copy `apps/ai-service/.env.example` to `apps/ai-service/.env` and set the same `PYTHON_SERVICE_SECRET` plus `STORAGE_ALLOWED_HOSTS` (the S3 endpoint hostname) there. The Python container receives only those two settings:

```sh
docker compose up -d ai-service resume-worker
```

The FastAPI service listens on container port 8000 and binds to localhost only when published by Compose. It accepts only signed HTTPS URLs from the configured Neon endpoint host. It does not receive database or object-storage credentials.

## LLM provider gateway

The API uses a structured-output gateway with official provider SDK adapters for OpenAI, Gemini, Anthropic and OpenRouter. Set `LLM_PROVIDER` to select the default provider and its provider-specific API key/model. `LLM_FALLBACK_PROVIDERS` optionally lists fallback providers in order; a fallback is skipped when its credentials are absent or its configured model lacks the required structured-output capability. `LLM_FEATURE_MODELS_JSON` can override models per feature, for example:

```dotenv
LLM_PROVIDER=gemini
LLM_FALLBACK_PROVIDERS=openai,anthropic
LLM_FEATURE_MODELS_JSON={"roadmap":{"provider":"gemini","model":"gemini-3.8-flash"},"interview_questions":{"provider":"openai","model":"gpt-4.1-mini"}}
```

Supported feature keys are `roadmap`, `resume_quality`, `resume_profile_extraction`, `interview_questions`, and `interview_evaluation`. Model capabilities are explicitly registered in `src/integrations/llm/gateway/model-registry.ts`; unregistered models fail closed instead of assuming structured-output support. All provider responses are parsed as JSON and then validated by the feature's Zod schema. Requests use bounded timeouts and retry transient failures; prompt contents are not logged. Token usage is recorded for all providers; OpenRouter cost is recorded when the provider returns it, while other provider costs remain unknown unless a pricing source is configured.

To calculate estimated cost for providers that do not return usage cost, configure a dated price snapshot in USD per million tokens, keyed by `provider:model`, for example `LLM_MODEL_PRICING_JSON={"gemini:gemini-3.8-flash":{"inputUsdPerMillion":0.1,"outputUsdPerMillion":0.4}}`. Refresh these values from the provider before relying on cost estimates. Job embeddings use the separately registered Gemini model in `GEMINI_EMBEDDING_MODEL` (default `gemini-embedding-001`); changing its model or dimension requires a new vector column and re-embedding before vectors can be compared.

## Runtime scripts

- `bun run dev` — Bun watch mode for local development
- `bun run build` — generate Prisma 7 and emit Node-compatible JavaScript
- `bun run start` — start the compiled service with Node.js
- `bun run check-types` — type-check the API source
- `bun run prisma7:generate` — regenerate the Prisma 7 client

The Docker image is built from the repository root with `docker build -f apps/api/Dockerfile .`. It expects runtime values to be supplied by the deployment environment; secrets are not copied into the image.

## Backup and recovery

Take a database backup before applying a reviewed migration and on a schedule appropriate to the deployment's recovery-point objective. For PostgreSQL-compatible Neon branches, `pg_dump` creates a portable custom-format backup:

```bash
pg_dump --format=custom --no-owner --no-acl "$DATABASE_URL" --file "skillsync-$(date -u +%Y%m%dT%H%M%SZ).dump"
```

Keep backups encrypted, access controlled, and outside the application database. Do not commit them. Neon branch restore and point-in-time recovery can be used for branch-level recovery; retain an independent dump for recovery outside the Neon project.

To recover into a **new, empty** PostgreSQL database with the required `vector` extension available, set `RESTORE_DATABASE_URL` to that target and run:

```bash
pg_restore --no-owner --no-acl --dbname "$RESTORE_DATABASE_URL" skillsync-backup.dump
```

Then start the API and check `GET /ready` before switching traffic. Do not use `--clean` against a shared or production database as a routine restore step. Keep object-storage recovery separate: preserve the private Neon bucket and verify its object inventory and CORS policy independently. Practice restoring a backup before relying on it.

## Continuous integration and deployment

GitHub Actions runs the frozen Bun install, workspace type check, and workspace build on pushes and pull requests. Deployment is intentionally platform-specific: configure the chosen platform to build `apps/api/Dockerfile` from the repository root, deploy the Next.js app from `apps/web`, run the API with Node.js 24, and provide runtime secrets through that platform's secret manager. Apply reviewed Prisma migrations before routing traffic and verify `/ready`, Sentry error reporting, Redis workers, LiveKit connectivity, and private object-storage access in the deployed environment. The repository does not select a hosting provider or automatically deploy production.

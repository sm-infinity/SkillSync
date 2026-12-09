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

Resume uploads use a private S3-compatible object store. Set `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_ENDPOINT_URL_S3` (or `AWS_ENDPOINT_URL`), `AWS_REGION`, and `NEON_STORAGE_BUCKET`; equivalent `PRISMA_S3_ACCESS_KEY_ID`, `PRISMA_S3_SECRET_ACCESS_KEY`, `PRISMA_S3_ENDPOINT`, `PRISMA_S3_REGION`, and `PRISMA_S3_BUCKET` aliases are also accepted for Prisma Storage credentials. AWS variables take precedence when both forms are set. Before its first upload, the API checks the bucket's CORS policy and adds browser methods/headers for `WEB_URL` if needed. Set `STORAGE_CORS_ALLOWED_ORIGINS` when more than one web origin is used. The storage credential must be allowed to read and update bucket CORS. The API returns short-lived upload and download URLs and never sends storage credentials to the browser.

From `apps/api`, generate the Prisma 7 client and start the API:

```bash
bun run prisma7:generate
bun run dev
```

The API listens on `http://localhost:4000`. `GET /health` is a process liveness check. `GET /ready` checks PostgreSQL and, when `REDIS_URL` is configured, the queue service; it returns `503` until required dependencies are reachable. API responses use `{ success, data }` on success and `{ success: false, error: { code, message } }` for failures.

The API, queues, and workers emit JSON log events to stdout. API completion events include the request ID, route template, HTTP status, and duration; they exclude query strings, request bodies, and candidate identifiers. Error events include the request ID and error type for correlation with Sentry.

`TRUST_PROXY_HOPS` defaults to `0` for local development. Set it to the exact number of trusted reverse proxies in front of the API in the deployment environment so Express derives client IPs correctly for rate limiting; do not enable proxy trust without matching the actual network path.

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
- `GET /api/v1/skills?q=...`, `GET/PUT /api/v1/skills/me`, `GET/POST /api/v1/skills/assessments`, and `GET /api/v1/skills/gaps?targetRole=...`
- `GET /api/v1/auth/me`
- `GET/PATCH /api/v1/users/me`
- `GET/PATCH /api/v1/profile`
- `GET /api/v1/profile/completion`
- `GET/PUT /api/v1/onboarding`
- `POST /api/v1/onboarding/complete`
- `GET/POST /api/v1/education` and `PATCH/DELETE /api/v1/education/:id`
- `GET/POST /api/v1/experience` and `PATCH/DELETE /api/v1/experience/:id`
- `GET/POST /api/v1/projects` and `PATCH/DELETE /api/v1/projects/:id`
- `GET /api/v1/jobs` with optional `q`, `company`, `location`, `arrangement`, `employmentType`, `entryLevel`, `salaryMin`, and `salaryMax` filters; `GET /api/v1/jobs/:id` for a verified active listing
- `GET /api/v1/jobs/:id/match` for a versioned candidate-specific relevance explanation and `GET /api/v1/companies/recommended` for grouped company recommendations
- `GET /api/v1/saved-jobs`, `POST /api/v1/jobs/:id/save`, and `DELETE /api/v1/jobs/:id/save`
- `GET/POST /api/v1/applications`, `PATCH/DELETE /api/v1/applications/:id`, `POST /api/v1/applications/:id/notes`, and `DELETE /api/v1/applications/:id/notes/:noteId`
- `GET /api/v1/dashboard/overview`
- `GET /api/v1/notifications?limit=20`, `POST /api/v1/notifications/:id/read`, and `POST /api/v1/notifications/read-all` for account-scoped in-app alerts
- `GET /api/v1/llm/config` for the configured provider/model routes used by consent disclosures
- `GET /api/v1/roadmaps`, consent-gated `POST /api/v1/roadmaps/generate`, task progress at `PATCH /api/v1/roadmaps/:roadmapId/tasks/:taskId`, task edits at `PATCH /api/v1/roadmaps/:roadmapId/tasks/:taskId/details`, milestone edits/rescheduling at `PATCH /api/v1/roadmaps/:roadmapId/milestones/:milestoneId`, and custom activities at `POST /api/v1/roadmaps/:roadmapId/milestones/:milestoneId/tasks`
- `GET/POST /api/v1/interviews`, `GET /api/v1/interviews/:sessionId`, plus start, answer, voice, complete, abandon and owner-scoped session deletion actions
- `GET /api/v1/resumes`, `POST /api/v1/resumes/upload-url`, `POST /api/v1/resumes/confirm-upload`, `GET /api/v1/resumes/:id/download`, and `DELETE /api/v1/resumes/:id`
- `POST /api/v1/resumes/:id/analyze`, processing status and analysis reads, consent-gated profile extraction, candidate confirmation/dismissal of extracted entities, consent withdrawal, and consent-gated resume quality feedback
- `GET /api/v1/privacy/export` downloads an account-scoped JSON export; `DELETE /api/v1/privacy/account` permanently deletes the signed-in Clerk identity and SkillSync records after the caller sends `{ "confirmation": "DELETE" }`

OpenAPI 3.1 is served as JSON at `GET /openapi.json`. The document describes the current API routes, Clerk bearer authentication for candidate routes, request models, and the standard success/error envelopes.

The privacy export includes profile and activity records plus 15-minute presigned download links for active resume files. Account deletion removes pending and retained resume queue jobs, private resume objects, account-linked AI usage and audit records, the Clerk identity, and the relational user row (whose owned records cascade). If a resume job is actively processing or an external cleanup step fails, deletion stops with an error so the user can retry; storage deletion may have partially completed if Clerk is unavailable.

The dashboard notification menu shows in-app alerts when resume processing completes or fails, an interview report is ready, or a career roadmap is generated. Notification reads are scoped to the authenticated candidate. Email delivery and notification preference controls are not implemented.

Candidates can separately opt in to send and save spoken interview transcripts for feedback when they create a session. Without this opt-in, the agent does not forward conversation text to SkillSync. The shared `INTERVIEW_AGENT_CALLBACK_SECRET` and the agent's `SKILLSYNC_API_URL` must be configured for transcript sync. Candidates can delete a saved interview session from history after ending an active session; deletion removes the session, written and spoken answers, transcripts, evaluations, report, and cascaded configuration/questions, and revokes the session's AI consent records.

The dashboard overview derives profile completion, processed resume count, saved jobs, application stages, interview totals, distinct profile skills, and active-roadmap task progress from the authenticated candidate's records. Empty counts are returned as zero; roadmap percentage is `null` when there are no active roadmap tasks.

Roadmap versions preserve generated milestones and task progress. Generating a new version archives the prior active version in the same transaction. Candidates can edit milestone titles and descriptions, set or reschedule milestone due dates, edit task details, add a learning resource link, and add custom activities; each operation verifies ownership through the parent roadmap. Resource URLs are candidate-supplied HTTP(S) links and are not generated or verified by SkillSync. Candidates may separately opt in to use their latest completed interview's lowest rubric scores to add local practice tasks; interview answers and scores are not sent to roadmap providers. At creation time, up to five active job listings with a recent verification and a matching target-role title are linked as related opportunities. Their availability is checked again when roadmaps are read; expired listings remain part of the historical snapshot but their application links are hidden.

The onboarding endpoints persist profile, education, and job-preference data in a transaction. Requests require a Clerk session token. The API synchronizes a candidate's internal user record from Clerk and checks record ownership through the authenticated user's internal ID. Education, experience, and project operations scope every read, update, and delete by that internal user ID. Roadmap generation requires a fresh explicit consent submission; it records the selected policy version and provider set before sending the candidate's target role, career stage, experience level, skills saved to the profile, and interests to configured roadmap providers.

Job discovery reads only active listings verified within the last seven days. Its entry-level filter uses explicit entry/junior/graduate/intern labels in the source title or seniority, or a structured maximum of one year of experience; it excludes listings without that evidence. The worker imports the public Remote OK JSON feed every six hours, as its [API guidance](https://remoteok.com/faq) requests source attribution and direct links to original postings; listings show “Remote OK” beside the verified date and link to the source post. Configure and start the worker with `bun run worker:jobs` from `apps/api` or `docker compose --profile job-ingestion up -d --build job-ingestion-worker`. Optional Greenhouse boards are synchronized hourly using public board slugs in `GREENHOUSE_BOARD_TOKENS=board-a,board-b`; the adapter normalizes descriptions, tracks provenance and ingestion runs, deduplicates by source and external job ID, and closes missing listings only after a complete successful upstream response. Greenhouse's official API documents public GET access to the board and its published jobs [here](https://docs.greenhouse.io/job-board). Saved jobs and application status changes are scoped to the authenticated candidate; status changes are recorded in the application event history. The tracker returns each candidate's event history and notes, and dashboard application-stage counts are derived from that candidate's persisted applications.

Job search combines PostgreSQL full-text ranking with cosine-distance retrieval in pgvector. Job vectors are derived only from public job title, company, location, and description text; an ingestion run embeds up to 50 changed listings per pass using Gemini `gemini-embedding-001` at 1,536 dimensions, with five-item requests spaced 20 seconds apart to stay within free-tier token quotas. Search falls back to full-text ranking while Gemini is unavailable or before a listing has an embedding. The vector extension and nullable `EmbeddingRecord.vector` column are managed by the `job-vector-search` Prisma migration. No approximate index is created while the catalog is small.

Company recommendations and per-job matches rank available verified listings against the candidate's preferred roles and locations, candidate-confirmed skills, work preferences, experience titles, and completed interview targets/focus areas. The deterministic `company-relevance-v2` score uses role title overlap (45%), skill coverage (35%), location (10%), work arrangement (5%), and employment type (5%); unavailable signals are excluded and remaining weights are renormalized. When structured `JobSkill` data is present, required skill coverage contributes 80% of the skill component and preferred skill coverage contributes 20%; explanations report matched skills and unmatched required skills. Where structured requirements are absent, listing text mentions are used as a lower-confidence fallback and are clearly labeled as mentions, not employer requirements. Detailed per-job matches are stored with algorithm version, component scores, evidence, and explanations when requested. Recommendations return an explicit empty-state message when the candidate or listing data is insufficient.

The idempotent `seed:skills` command inserts the curated starter taxonomy and aliases. Skill profile edits replace only candidate-declared skills. Extracted, assessed and verified records are retained. Candidate self-assessments are stored separately with optional self-reported proficiency, reflection score and evidence; they are not marked as verified. Skill gap comparisons use structured `JobSkill` records attached to matching active job titles, or clearly labeled catalogue skill mentions when structured requirements are absent. Mentions are not represented as employer requirements. If listings or skill signals are missing, the API returns an explicit empty-state message.

Resume metadata is ownership-scoped and stored in PostgreSQL; binaries are stored in a private S3-compatible bucket. Upload confirmation checks the uploaded object's size, MIME metadata and file signature, then creates a durable BullMQ processing record. The resume worker downloads a short-lived signed URL, calls the private FastAPI service for bounded PDF/DOCX extraction and OCR fallback, stores page text and provenance in `ResumeSection`, and exposes processing status and extracted text through authenticated routes. Retry and failure state is retained in PostgreSQL. Deleting a resume stops its queued jobs, refuses while processing is active, removes stored objects and cascades extracted text, analyses, entities and resume skills; related AI consents are revoked. AI quality feedback and profile extraction are separate explicit-consent actions. Profile extraction stores evidence-backed candidates without changing the profile; the candidate can edit, confirm, or dismiss each item. Confirmation writes profile, experience, education and skill records; withdrawing extraction consent removes unconfirmed suggestions while preserving candidate-confirmed profile data.

Start the private extraction service and worker after configuring `PYTHON_SERVICE_URL`, `PYTHON_SERVICE_SECRET`, `REDIS_URL`, and S3-compatible storage values in `apps/api/.env`. Copy `apps/ai-service/.env.example` to `apps/ai-service/.env` and set the same `PYTHON_SERVICE_SECRET` plus `STORAGE_ALLOWED_HOSTS` (the S3 endpoint hostname) there. The Python container receives only those two settings:

```sh
docker compose up -d ai-service resume-worker
```

The FastAPI service listens on container port 8000 and binds to localhost only when published by Compose. It accepts only signed HTTPS URLs from the configured S3-compatible endpoint host. It does not receive database or object-storage credentials.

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

Then start the API and check `GET /ready` before switching traffic. Do not use `--clean` against a shared or production database as a routine restore step. Keep object-storage recovery separate: preserve the private bucket and verify its object inventory and CORS policy independently. Practice restoring a backup before relying on it.

## Continuous integration and deployment

GitHub Actions runs the frozen Bun install, workspace type check, and workspace build on pushes and pull requests. Deployment is intentionally platform-specific: configure the chosen platform to build `apps/api/Dockerfile` from the repository root, deploy the Next.js app from `apps/web`, run the API with Node.js 24, and provide runtime secrets through that platform's secret manager. Apply reviewed Prisma migrations before routing traffic and verify `/ready`, Sentry error reporting, Redis workers, LiveKit connectivity, and private object-storage access in the deployed environment. The repository does not select a hosting provider or automatically deploy production.

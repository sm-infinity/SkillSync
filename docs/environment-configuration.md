# Environment configuration

Copy the checked-in examples and keep actual values in ignored local environment files or a deployment secret manager:

| Service | Example | Local file |
| --- | --- | --- |
| Web | `apps/web/.env.example` | `apps/web/.env.local` |
| API and workers | `apps/api/.env.example` | `apps/api/.env` |
| LiveKit agent | `apps/agent/.env.example` | `apps/agent/.env` |
| Document service | `apps/ai-service/.env.example` | `apps/ai-service/.env` |

The API and its workers share the API environment. The Python container receives only `PYTHON_SERVICE_SECRET` and `STORAGE_ALLOWED_HOSTS` through Compose. Do not pass database credentials or S3 credentials to the Python process.

## Core settings

- `DATABASE_URL`: PostgreSQL URL used for API traffic. For hosted PostgreSQL, use the provider's pooled URL when supported.
- `DATABASE_URL_UNPOOLED`: direct URL for Prisma CLI migration commands. `DIRECT_DATABASE_URL` is accepted as a fallback.
- `REDIS_URL`: queue and readiness dependency. Compose overrides this to `redis://redis:6379` for containers; local Bun processes use `redis://localhost:6379`.
- `CLERK_SECRET_KEY` and `CLERK_PUBLISHABLE_KEY`: API Clerk credentials. `CLERK_AUTHORIZED_PARTIES` is a comma-separated list of allowed web origins.
- `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`: web publishable key for the same Clerk instance. The `NEXT_PUBLIC_` prefix means the value is visible in browser bundles; never put secrets there.
- `NEXT_PUBLIC_API_URL`: API origin used by the web app; defaults to `http://localhost:4000`.
- `WEB_URL`: web origin used by API security and storage CORS configuration.

## Optional integrations

- Resume object storage needs `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_ENDPOINT_URL_S3` (or `AWS_ENDPOINT_URL`), `AWS_REGION`, and `NEON_STORAGE_BUCKET`. `PRISMA_S3_*` aliases are documented in the API README. Configure `STORAGE_CORS_ALLOWED_ORIGINS` for additional web origins.
- Resume extraction needs `PYTHON_SERVICE_URL`, `PYTHON_SERVICE_SECRET`, and the Python service's matching secret plus `STORAGE_ALLOWED_HOSTS` set to the storage endpoint hostname.
- LLM features need the selected provider's API key and supported model. `LLM_PROVIDER` selects OpenAI, Gemini, Anthropic, or OpenRouter. See the API README for feature model overrides and fallback configuration.
- Voice requires `LIVEKIT_URL`, `LIVEKIT_API_KEY`, and `LIVEKIT_API_SECRET` in API and agent configuration. Transcript persistence additionally requires matching `INTERVIEW_AGENT_CALLBACK_SECRET` in API and agent and `SKILLSYNC_API_URL` in agent. Transcript consent is opt-in per interview.
- `SENTRY_DSN` enables API error reporting; `NEXT_PUBLIC_SENTRY_DSN` is the browser-side web DSN if configured.

See each `.env.example` for the complete variable list and [service guides](README.md) for behavior. Rotate credentials through the relevant provider and secret manager; do not commit, log, or paste secret values into issue reports.

# SkillSync architecture

SkillSync is a Bun-managed Turborepo monorepo. It uses a modular Node.js API for candidate data and orchestration, a Next.js App Router client, PostgreSQL through Prisma ORM 7, and separate workers for document processing and job ingestion.

## Services

| Workspace | Responsibility | Main entry point |
| --- | --- | --- |
| `apps/web` | Candidate UI, Clerk session, API calls, LiveKit room client | `app/` and `components/` |
| `apps/api` | Authenticated REST API, domain rules, database access, queues, provider integrations | `app.ts`, `src/server.ts` |
| `apps/ai-service` | Private PDF/DOCX text extraction and OCR fallback | `app/main.py` |
| `apps/agent` | LiveKit voice interviewer using prepared interview questions | `src/main.ts` |
| `packages/ui` | Shared React UI primitives | `src/` |

```mermaid
flowchart LR
  Candidate[Candidate browser]
  Web[Next.js web app]
  API[Express API]
  DB[(PostgreSQL + pgvector)]
  Redis[(Redis + BullMQ)]
  Store[(Private S3-compatible object storage)]
  Extract[Private FastAPI document service]
  Jobs[Job ingestion worker]
  Resume[Resume worker]
  Agent[LiveKit voice agent]
  LLM[Configured LLM providers]
  LK[LiveKit]

  Candidate --> Web
  Web -->|Clerk bearer session| API
  API --> DB
  API --> Redis
  API -->|Presigned upload/download URLs| Store
  Redis --> Resume
  Resume -->|Short-lived signed URL| Extract
  Extract -->|Read document| Store
  Resume --> DB
  Jobs --> DB
  Jobs --> LLM
  API --> LLM
  Web <-->|Audio room| LK
  Agent <-->|Realtime session| LK
```

## Request and identity flow

The browser obtains a Clerk session token and sends it to the API. Clerk middleware verifies the session, and the API resolves it to an internal `User` row. Domain services receive that internal user ID and scope candidate-owned queries by it. The API uses a standard `{ success, data }` envelope and returns a consistent error envelope for failures.

The web app uses TanStack Query for server state. Existing onboarding, profile, resume, job, application, skill, roadmap, and interview pages call the API through `apps/web/lib/api.ts`; loading and error states live in their current UI components.

The dashboard notification menu reads account-scoped in-app notifications. Resume processing outcomes, completed interview reports, and generated roadmaps create notifications in the same database transaction as the corresponding result. Mark-read operations are also scoped to the authenticated account. Email delivery is not configured.

## Data and domain boundaries

`apps/api/prisma/schema.prisma` is the model source of truth. Profile, education, experience, projects, skills, resumes, jobs, applications, interviews, roadmaps, consent, and AI usage records are relational data in PostgreSQL. Prisma 7 uses the `pg` adapter for runtime queries. Prisma migrations use the direct connection URL; normal requests use the pooled URL.

Domain rules live under `apps/api/src/modules/`. Integrations for Clerk, LLM providers, LiveKit, object storage, job sources, and the Python service live under `apps/api/src/integrations/`. The Prisma compatibility wrapper in `src/prisma/db.ts` keeps existing domain call sites on the generated Prisma client.

## Resume processing

The browser requests an upload URL from the API and uploads directly to private S3-compatible storage. The API verifies the uploaded object’s metadata and file signature before creating a BullMQ job. The resume worker fetches a short-lived signed URL and calls the private FastAPI service with an authenticated internal request. The Python service permits only configured storage hosts, enforces size and page limits, extracts PDF/DOCX text, and uses OCR when needed. Extracted pages and provenance are stored in PostgreSQL.

Profile extraction and resume-quality feedback are separate consent-gated LLM actions. Profile extraction creates evidence-backed suggestions. The candidate can edit, confirm, or dismiss suggestions; only confirmed data is applied to the candidate profile. Deleting a resume removes its objects, version data, extracted text, analyses, entities, and source evidence, and revokes resume-specific AI consent. Confirmed profile data is retained.

## Job ingestion and matching

The BullMQ job worker imports the public Remote OK feed and optionally configured public Greenhouse boards. Source IDs and external IDs support deduplication. Listings are searchable only while active and recently verified. Search combines PostgreSQL text ranking with pgvector similarity where embeddings are available. Matching responses persist the algorithm version and evidence used for their explanations. Job listings are external data and link back to their original source.

The ingestion worker requires Redis and its API environment. Start it with `bun run worker:jobs` from `apps/api` or the documented Docker Compose job-ingestion profile. The UI shows empty states when no verified listing data is available; it does not manufacture vacancies.

## Interviews and roadmaps

Interview question plans are generated through the LLM gateway and saved with the session configuration. Written answers, written transcripts, evaluation dimensions, and reports are persisted in PostgreSQL. A LiveKit agent can conduct a voice session using the prepared questions. Spoken text is forwarded to SkillSync only after a separate session-level opt-in; raw audio is not stored. Reports use written responses and consented voice responses. LiveKit project recording remains disabled unless its retention is separately disclosed and consented.

Roadmap generation requires explicit consent before sending the candidate’s target role, career stage, experience level, profile skills, and interests to configured providers. The accepted policy version and provider set are recorded. Roadmap versions, milestones, tasks, and progress are stored in PostgreSQL so earlier plans remain reviewable.

## External dependencies and runtime configuration

- Clerk keys and authorized web origins are required for authenticated API use.
- PostgreSQL is required for API readiness; Redis is required for background workers.
- Resume uploads require a private S3-compatible bucket, credentials, endpoint, region, and browser CORS configuration.
- Resume extraction requires the private Python service and a shared service secret.
- LLM features require credentials and a supported provider/model configuration.
- Voice sessions require LiveKit URL, API key, secret, and a running agent configured with the same agent name.
- Job discovery requires the job-ingestion worker to run. Greenhouse ingestion additionally requires public board tokens.

See [the API setup and operations guide](../apps/api/README.md), [the document service guide](../apps/ai-service/README.md), [the agent guide](../apps/agent/README.md), and [the operations runbook](operations.md) for local setup, migration, recovery, and deployment details.

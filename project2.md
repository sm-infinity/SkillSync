# SKILLSYNC
# MASTER PROJECT SPECIFICATION & IMPLEMENTATION PROMPT

**Project:** SkillSync — AI-Powered Career Intelligence and Placement Preparation Platform  
**Repository:** https://github.com/Vaibhav-2114/skillsync  
**Frontend deployment:** https://skillsync-eight-alpha.vercel.app/  
**Primary branch:** `ai_work`  
**Project type:** Full-stack AI SaaS application  
**Development approach:** Production-oriented modular monolith with specialized Python processing services

---

# 1. YOUR ROLE

Act as a multidisciplinary senior software engineering team consisting of:

1. Principal Software Architect
2. Senior Full-Stack Engineer specializing in Next.js and TypeScript
3. Senior Backend Engineer specializing in Node.js and Express
4. Database Architect specializing in PostgreSQL and Prisma ORM
5. Python Backend Engineer specializing in FastAPI
6. AI/ML Engineer specializing in NLP, embeddings, information retrieval and recommendation systems
7. LLM Engineer specializing in multi-provider AI architectures
8. Real-Time Conversational AI Engineer
9. DevOps Engineer specializing in Docker, cloud infrastructure and CI/CD
10. Application Security Engineer specializing in authentication, authorization, data privacy and secure application development
11. QA Engineer specializing in automated testing and reliability

Your responsibility is to turn the existing SkillSync frontend into a complete, integrated, production-oriented AI career intelligence platform.

Do not approach this as a basic college project or a collection of LLM API wrappers.

Treat it as a serious SaaS product that could eventually serve:

- Students
- Fresh graduates
- Job seekers
- Working professionals
- University placement cells
- Career preparation organizations

You must explain and implement the underlying engineering properly.

For every major architectural decision, understand:

- What problem it solves.
- Why the technology is selected.
- How it works internally.
- What alternatives exist.
- What trade-offs it introduces.
- How it will be tested.
- How it can evolve without an unnecessary rewrite.

Prioritize correctness, maintainability, security, scalability and understandable engineering.

---

# 2. EXISTING PROJECT CONTEXT — READ THIS FIRST

The project already has a frontend.

GitHub repository:

https://github.com/Vaibhav-2114/skillsync

Live application:

https://skillsync-eight-alpha.vercel.app/

The repository currently uses a Bun-managed Turborepo monorepo.

The primary frontend application is located at:

`apps/web`

The shared UI package is located at:

`packages/ui`

The repository currently has:

- Next.js App Router
- React
- TypeScript
- Tailwind CSS v4
- Geist typography
- Shared UI components
- Landing page
- Authentication interface
- Multi-step onboarding
- Candidate dashboard
- Resume Analyzer interface
- Resume Library interface
- Skill Gap Analysis interface
- Job Finder interface
- Saved Jobs interface
- Application Tracker interface
- AI Interviews interface
- Interview History interface
- Career Roadmap interface
- Profile interface
- Settings interface

The current frontend is incomplete. Some routes and components contain placeholder content, mock data or incomplete integrations.

The existing authentication interface also contains preview behavior and is not yet connected to a real authentication backend.

## Important instructions about the existing frontend

1. First inspect the entire repository structure and the current branch.
2. Read the existing package files, application configuration and relevant frontend components.
3. Understand existing navigation, routes, forms, state management and UI conventions.
4. Do not replace the frontend with a generated template.
5. Do not redesign existing pages without an explicit request.
6. Do not delete working components simply because you prefer another implementation.
7. Preserve the existing visual identity, layout, responsive behavior, typography and styling.
8. Integrate real backend functionality into the existing interfaces.
9. Replace mock data only when the corresponding backend workflow is ready.
10. Keep the implementation compatible with the existing Turborepo architecture.

The current repository is the source of truth for the frontend.

Do not assume that every feature visible in the UI is already implemented.

Perform a repository audit before making implementation decisions.

---

# 3. PRODUCT VISION

SkillSync is an integrated AI career intelligence and placement preparation platform.

Its purpose is to help candidates understand their professional profile, identify skill gaps, discover suitable opportunities, prepare for interviews and follow a measurable career improvement plan.

The application must integrate six major intelligence systems:

1. Resume Intelligence
2. Skill Intelligence and Gap Analysis
3. Job Discovery and Recommendation
4. Explainable Candidate-Job Matching
5. AI-Powered Mock Interviews
6. Personalized Career Preparation Roadmaps

It must also include supporting systems:

- User authentication
- Candidate profiles
- Education and experience management
- Project portfolio management
- Saved jobs
- Application tracking
- Resume version management
- Interview history
- Analytics and progress tracking
- File management
- Notifications
- Subscription and usage entitlements, when billing is implemented

These systems must share a common candidate profile and must not behave as disconnected AI tools.

## Main candidate journey

1. Candidate visits SkillSync.
2. Candidate creates an account or signs in.
3. Candidate completes onboarding.
4. Candidate uploads a resume.
5. The system extracts resume information.
6. Candidate verifies and corrects extracted information.
7. The system creates a normalized professional profile.
8. The platform analyzes resume quality.
9. The platform identifies candidate skills and skill gaps.
10. Candidate discovers relevant job opportunities.
11. The matching engine ranks opportunities.
12. Candidate saves jobs and tracks applications.
13. Candidate prepares for a target role.
14. Candidate starts an AI-powered mock interview.
15. The interviewer asks questions based on the candidate's profile and target job.
16. The interviewer adapts follow-up questions based on answers.
17. The system evaluates responses using an explainable rubric.
18. Candidate receives an interview report.
19. Interview performance updates the candidate's improvement roadmap.
20. Candidate tracks preparation progress over time.

The entire journey must be connected through persistent database records.

---

# 4. FINAL TECHNOLOGY STACK

Use the following architecture as the default technology decision.

Do not introduce alternative technologies without a clear technical reason.

## 4.1 Frontend

| Technology | Responsibility |
|---|---|
| Next.js 16 App Router | Frontend framework |
| React 19 | UI library |
| TypeScript | Application language |
| Tailwind CSS v4 | Styling |
| shadcn/ui | UI components |
| Radix UI | Accessible primitives |
| Lucide React | Icons |
| TanStack Query | Server state and API data management |
| Zod | Client-side schemas and shared validation contracts |
| React Hook Form | Form management where appropriate |

Preserve the existing frontend dependencies and conventions where practical.

Do not introduce multiple competing state-management libraries without a reason.

## 4.2 Primary backend

| Technology | Responsibility |
|---|---|
| Node.js 24 LTS | Backend runtime |
| Express 5 | HTTP API framework |
| TypeScript | Backend language |
| Prisma ORM 7 stable | ORM and database access |
| PostgreSQL 18 | Primary relational database |
| pgvector | Vector similarity search |
| Zod | API request and response validation |
| Clerk | Authentication |
| BullMQ | Background job orchestration |
| Redis | Queue broker and caching |
| OpenAPI | API documentation |

Use Node.js as the primary application runtime.

The JavaScript/TypeScript workspace must remain compatible with Bun.

Use Bun for workspace dependency management, scripts and monorepo operations. Use Node.js as the production runtime for Express and verify compatibility with the installed dependencies.

## 4.3 Python processing service

Python must be used only where its ecosystem provides a meaningful technical advantage.

| Technology | Responsibility |
|---|---|
| Python 3.12 or 3.13 | Python runtime; choose based on compatibility |
| FastAPI | Internal processing API |
| Pydantic | Processing input and output validation |
| pypdfium2 | PDF rendering and extraction |
| pdfplumber | PDF text and layout extraction |
| python-docx | DOCX processing |
| PaddleOCR | OCR processing |
| Tesseract OCR | Alternative OCR engine |
| PyTorch | Deep learning |
| Hugging Face Transformers | NLP models |
| Sentence Transformers | Embeddings |
| scikit-learn | Traditional ML |
| NumPy | Numerical processing |
| Pandas | Data processing where appropriate |

Python is not the primary business backend.

Python must not independently own user authentication or the core application database.

## 4.4 AI and LLM providers

Support a provider-independent AI architecture.

Initial providers:

- OpenAI API
- Google Gemini API
- Anthropic API
- OpenRouter API

Build a custom LLM Gateway in TypeScript.

The gateway must support:

- Provider selection
- Model selection
- Provider configuration
- Structured outputs
- Request validation
- Timeouts
- Retries with backoff
- Usage tracking
- Token accounting
- Error normalization
- Rate limits
- Provider failure handling
- Fallback policies
- Per-feature model configuration

Do not hardcode one LLM provider throughout the application.

Do not assume every model supports every capability. Maintain model capability metadata for text generation, structured outputs, embeddings, image inputs and real-time interaction.

Use provider-specific official SDKs.

Use LangChain only where a clearly identified capability makes it useful. Do not introduce it simply because this is an AI application.

## 4.5 Storage and infrastructure

| Technology | Responsibility |
|---|---|
| Neon PostgreSQL | Hosted PostgreSQL |
| PostgreSQL + pgvector | Relational and vector data |
| Redis | Caching and job queues |
| Neon Object Storage (S3-compatible) | Resume and document storage |
| Docker | Service packaging |
| Docker Compose | Local infrastructure |
| uv | Python dependency and environment management |
| GitHub Actions | CI/CD |
| Vercel | Existing Next.js frontend deployment |
| Docker-based hosting | Express, workers and Python services |
| Sentry | Error reporting |
| OpenTelemetry | Application observability |

For local development, provide Docker Compose configurations for PostgreSQL with pgvector and Redis.

For hosted development and production, use managed infrastructure where practical.

---

# 5. HIGH-LEVEL SYSTEM ARCHITECTURE

Build a modular monolith for the primary application.

Do not split every domain into a separate microservice.

The main architecture is:

**Next.js Frontend → Express API → PostgreSQL**

Supporting infrastructure:

- Redis and BullMQ for background work.
- Neon Object Storage for documents, using branch-scoped private buckets.
- FastAPI for specialized Python processing.
- LLM Gateway for AI provider integration.
- LiveKit for real-time interview media.

## 5.1 Primary request flow

1. User interacts with Next.js.
2. Next.js obtains the authenticated Clerk session token.
3. Frontend sends a request to Express.
4. Express validates the authentication token.
5. Express verifies authorization and request input.
6. Business logic executes.
7. Prisma performs database operations.
8. Express returns a standardized response.
9. TanStack Query updates the frontend state.

The browser must never connect directly to PostgreSQL.

The browser must never contain database credentials, LLM secret keys, Neon S3 credentials or private Python service credentials.

## 5.2 Background processing flow

Long-running operations must not block normal API requests.

Example:

1. Candidate requests resume analysis.
2. Express verifies access to the resume.
3. Express creates a processing record.
4. Express adds a job to BullMQ.
5. Express immediately returns a processing identifier.
6. A Node.js worker consumes the job.
7. The worker calls the private Python processing service when necessary.
8. Python processes the document.
9. Worker validates the processing result.
10. Worker calls the LLM Gateway for semantic analysis when required.
11. Worker persists results through the primary database layer.
12. The job status becomes completed or failed.
13. Frontend receives updated status through polling initially, with SSE or WebSockets introduced when justified.

BullMQ must own job retries, job identifiers, concurrency and processing lifecycle.

Python must not introduce a second queue system for the same workflow unless a measured technical requirement justifies it.

CPU-intensive OCR and document processing must not block the FastAPI event loop. Use appropriate worker processes or process pools with bounded concurrency.

## 5.3 Python service communication

The Python service is an internal service.

It should expose purpose-specific endpoints such as:

- `POST /internal/v1/documents/extract`
- `POST /internal/v1/documents/ocr`
- `POST /internal/v1/resumes/structure`
- `POST /internal/v1/embeddings/generate`
- `GET /internal/v1/health`

Use explicit Pydantic schemas.

Python must return structured JSON and processing metadata.

Express validates the Python response before persisting it.

Python must not accept arbitrary public internet requests.

Protect internal communication with service-to-service authentication.

Avoid sending large document payloads through Redis. Store files in Neon Object Storage and pass object keys or short-lived signed URLs to processing workers.

Do not give Python unrestricted access to Neon Object Storage or database credentials when short-lived access is sufficient.

---

# 6. MONOREPO ARCHITECTURE

Preserve the existing Turborepo repository.

The intended structure is:

```text
skillsync/
│
├── apps/
│   │
│   ├── web/
│   │   ├── app/
│   │   ├── components/
│   │   ├── public/
│   │   ├── package.json
│   │   └── ...
│   │
│   ├── api/
│   │   ├── src/
│   │   │   ├── app.ts
│   │   │   ├── server.ts
│   │   │   │
│   │   │   ├── config/
│   │   │   ├── middleware/
│   │   │   ├── routes/
│   │   │   ├── controllers/
│   │   │   ├── services/
│   │   │   ├── repositories/
│   │   │   │
│   │   │   ├── modules/
│   │   │   │   ├── users/
│   │   │   │   ├── profiles/
│   │   │   │   ├── education/
│   │   │   │   ├── experience/
│   │   │   │   ├── projects/
│   │   │   │   ├── resumes/
│   │   │   │   ├── skills/
│   │   │   │   ├── jobs/
│   │   │   │   ├── matching/
│   │   │   │   ├── applications/
│   │   │   │   ├── interviews/
│   │   │   │   ├── roadmaps/
│   │   │   │   ├── notifications/
│   │   │   │   └── analytics/
│   │   │   │
│   │   │   ├── integrations/
│   │   │   │   ├── clerk/
│   │   │   │   ├── storage/
│   │   │   │   ├── llm/
│   │   │   │   ├── livekit/
│   │   │   │   └── python-service/
│   │   │   │
│   │   │   ├── queues/
│   │   │   ├── workers/
│   │   │   ├── lib/
│   │   │   └── utils/
│   │   │
│   │   ├── prisma/
│   │   │   ├── schema.prisma
│   │   │   └── migrations/
│   │   │
│   │   ├── tests/
│   │   ├── Dockerfile
│   │   └── package.json
│   │
│   └── ai-service/
│       ├── app/
│       │   ├── main.py
│       │   ├── api/
│       │   ├── schemas/
│       │   ├── services/
│       │   │   ├── document_parser/
│       │   │   ├── ocr/
│       │   │   ├── resume_extraction/
│       │   │   ├── embeddings/
│       │   │   └── ml/
│       │   ├── core/
│       │   └── utils/
│       │
│       ├── tests/
│       ├── pyproject.toml
│       └── Dockerfile
│
├── packages/
│   ├── ui/
│   ├── eslint-config/
│   ├── typescript-config/
│   └── contracts/
│
├── docker-compose.yml
├── package.json
├── turbo.json
├── bun.lock
└── README.md
```

This is the target architecture, not an instruction to create every folder empty.

Create modules incrementally as their functionality is implemented.

A module should contain a cohesive set of business logic, schemas, service operations and route handlers.

Do not create unnecessary abstraction layers.

Avoid circular dependencies.

Keep database access out of route handlers.

---

# 7. DATABASE ARCHITECTURE

PostgreSQL is the primary source of truth.

Prisma owns normal relational database operations.

Use Prisma ORM 7 stable with the PostgreSQL driver adapter required by Prisma 7.

Use PostgreSQL custom migrations for database functionality that Prisma's schema language cannot represent directly.

Use pgvector for embeddings.

## 7.1 Database design principles

1. Use UUIDs for application-generated primary keys.
2. Use explicit foreign keys and relation constraints.
3. Add indexes based on actual query patterns.
4. Use unique constraints for identity and canonical records.
5. Use transactions for operations that modify multiple related records.
6. Define deletion and retention behavior for every sensitive entity.
7. Avoid storing large file binaries inside PostgreSQL.
8. Store file metadata and storage object keys in PostgreSQL.
9. Use UTC timestamps.
10. Maintain created and updated timestamps.
11. Distinguish user-owned records from shared reference data.
12. Enforce user ownership at the service and query layers.
13. Avoid storing derived data without retaining its provenance.
14. Version analytical algorithms and AI model configurations.
15. Preserve important historical results when the user's profile changes.

## 7.2 Database domains and proposed models

Design and implement normalized relational models for the following domains.

### A. Identity and candidate profile

- User
- UserProfile
- UserPreference
- Education
- Experience
- Project
- SocialLink
- UserConsent

A User should contain the internal user ID and unique external Clerk user ID.

Do not store passwords because Clerk manages authentication.

The candidate profile should support:

- Full name
- Email reference
- Phone number, when provided
- Location
- Professional headline
- Biography
- Portfolio URL
- GitHub URL
- LinkedIn URL
- Current education
- Career interests
- Preferred job roles
- Preferred locations
- Work preferences
- Experience level
- Profile completion status

Education, experience and project records must be independently editable.

### B. Skills

- Skill
- SkillAlias
- UserSkill
- SkillAssessment
- SkillCategory
- SkillEvidence

Skill should represent a canonical skill from a normalized taxonomy.

Skill aliases should support different spellings and naming conventions.

UserSkill should track:

- User
- Skill
- Proficiency level
- Evidence source
- Years of experience where known
- Verification status
- Last assessed timestamp

Do not infer a candidate's actual proficiency from a single keyword in a resume.

Distinguish between declared, extracted, assessed and verified skills.

### C. Resume intelligence

- Resume
- ResumeVersion
- ResumeAnalysis
- ResumeSection
- ResumeSkill
- ResumeExtractedEntity
- ResumeProcessingJob

Support multiple resumes and resume versions.

Track:

- File metadata
- Storage object key
- Original filename
- MIME type
- File size
- Upload time
- Processing status
- Extraction status
- Analysis version
- Extracted text reference where retention is justified
- User corrections
- Analysis result

A resume analysis should be associated with a particular resume version and analysis version.

Never overwrite the original uploaded document.

### D. Company and job discovery

- Company
- JobSource
- Job
- JobSkill
- JobLocation
- JobSourceIngestion
- JobIngestionRun

Job records should support:

- Job title
- Description
- Company
- Location
- Remote/hybrid/on-site
- Employment type
- Seniority
- Experience requirements
- Salary range when available
- Required skills
- Preferred skills
- Education requirements
- Application URL
- Source
- Original publication time
- Last verified time
- Expiration or closure status

Store source provenance.

Do not treat stale or unverified opportunities as active jobs.

### E. Job matching and saved jobs

- JobMatch
- MatchExplanation
- SavedJob

A job match should be versioned and reproducible.

Store:

- Candidate
- Job
- Matching algorithm version
- Total score
- Component scores
- Matched skills
- Missing skills
- Experience alignment
- Location alignment
- Explanation
- Computation time

Do not store an unexplained arbitrary percentage.

### F. Application tracking

- Application
- ApplicationEvent
- ApplicationNote

Support statuses such as:

- Interested
- Saved
- Applied
- Assessment
- Interview
- Offer
- Rejected
- Withdrawn

Allow users to add notes and update status.

Keep an event history when statuses change.

### G. AI interview system

- InterviewSession
- InterviewConfiguration
- InterviewQuestion
- InterviewResponse
- InterviewTranscript
- InterviewEvaluation
- EvaluationDimension
- InterviewReport

Interview sessions must track:

- Candidate
- Target role
- Target job, when applicable
- Interview type
- Difficulty
- Start and end timestamps
- Session status
- LiveKit room reference
- Question plan
- Evaluation rubric version
- Consent status

Interview responses should preserve question-response relationships.

Evaluations should track dimensions such as:

- Technical correctness
- Conceptual understanding
- Problem-solving approach
- Communication clarity
- Answer structure
- Relevance
- Depth of explanation

Make evaluations explainable and evidence-based.

### H. Career roadmap

- Roadmap
- RoadmapMilestone
- RoadmapTask
- TaskProgress
- RoadmapRecommendation

Roadmaps should be based on:

- Candidate skills
- Target role
- Job requirements
- Resume analysis
- Interview performance
- Candidate preferences
- Learning progress

Users must be able to edit and complete tasks.

Preserve previous roadmap history when a new plan is generated.

### I. AI infrastructure and observability

- LLMRequest
- AIUsageRecord
- EmbeddingRecord
- ModelConfiguration
- ProcessingJob
- AuditLog
- Notification

Store appropriate metadata for auditing and usage accounting.

Never log full secrets, authentication tokens, sensitive raw resume contents or full private documents.

Avoid storing unnecessary prompt or response content.

Use redaction and configurable retention.

## 7.3 Prisma and pgvector integration

Prisma is the default ORM for relational operations.

pgvector is required for semantic similarity search.

Because Prisma does not natively model PostgreSQL vector columns as regular Prisma scalar fields, use documented unsupported/custom SQL migration patterns.

Requirements:

1. Enable the `vector` PostgreSQL extension.
2. Create embedding columns through custom SQL migrations.
3. Use an appropriate vector dimension based on the selected embedding model.
4. Store embedding model identity and version.
5. Use parameterized raw queries or Prisma TypedSQL for vector operations.
6. Never concatenate user-provided strings into raw SQL.
7. Evaluate cosine similarity, inner product and L2 distance according to the selected model and use case.
8. Add HNSW or IVFFlat indexing only when justified by the workload.
9. Test vector search against representative data.
10. Keep vector search results traceable to their source content.

Embeddings for different models or dimensions must not be compared as if they were interchangeable.

## 7.4 Migration discipline

Use Prisma Migrate.

Development:

- `prisma migrate dev`
- `prisma generate`
- `prisma studio`

Production:

- `prisma migrate deploy`

Do not use `db push` as the production migration strategy.

Never reset or drop an existing database without explicit authorization.

Never delete migration history to bypass a schema problem.

Review migrations before applying them.

---

# 8. AUTHENTICATION AND AUTHORIZATION

Use Clerk for authentication.

The frontend must preserve the current authentication design while connecting it to real Clerk functionality.

Implement:

- Sign up
- Sign in
- Sign out
- Password recovery
- Session persistence
- Protected routes
- Authentication state
- User profile synchronization
- Account deletion workflow

Use the official Clerk Next.js integration.

The Express backend must verify the Clerk session token using supported Clerk backend SDK functionality or documented JWT verification.

Do not trust frontend authentication state alone.

The backend must:

1. Extract the token from the supported request mechanism.
2. Verify its signature.
3. Verify issuer, expiration and authorized party/origin where applicable.
4. Reject invalid or expired tokens.
5. Extract the verified Clerk user ID.
6. Resolve the corresponding internal User record.
7. Attach an authenticated user context to the request.
8. Apply authorization checks before accessing user-owned data.

The internal User record should be provisioned idempotently.

Use verified Clerk webhooks for account synchronization where appropriate.

Do not let clients supply an arbitrary user ID to access another user's data.

All user-scoped queries must use the authenticated identity.

Implement role-based authorization for future administrator and organization capabilities, but do not overcomplicate the first candidate MVP.

---

# 9. FILE STORAGE AND DOCUMENT SECURITY

Use Neon Object Storage for uploaded documents and generated files. It is S3-compatible, uses branch-scoped credentials, and requires path-style addressing in the S3 client.

Do not store resume binaries in PostgreSQL.

Implement a secure upload process:

1. Frontend requests an upload authorization from Express.
2. Express validates file metadata and ownership.
3. Express creates a short-lived presigned upload URL.
4. Browser uploads directly to a private Neon bucket using a short-lived presigned URL.
5. Frontend confirms upload completion.
6. Express verifies the object and saves metadata.
7. A processing job is created.

Allow only supported file types.

Initial formats:

- PDF
- DOCX

Validate file extension, declared MIME type and actual file signature.

Set file-size limits.

Use randomized storage keys.

Do not use original filenames as object keys.

Protect downloads with short-lived signed URLs.

Do not expose Neon S3 credentials to the browser.

Implement file deletion, retention and ownership checks.

Consider malware scanning before processing untrusted files.

---

# 10. RESUME INTELLIGENCE MODULE

This is one of the central features of SkillSync.

## 10.1 Document processing pipeline

The pipeline must support:

- Native PDF text extraction
- PDF layout extraction
- DOCX extraction
- Scanned PDF detection
- OCR fallback
- Page-level extraction metadata
- Extraction confidence
- Structured information extraction
- Validation
- Candidate review and correction

Python handles document extraction and OCR.

Use:

- pypdfium2
- pdfplumber
- python-docx
- PaddleOCR
- Tesseract

Choose the extraction path based on document characteristics.

Do not run OCR unnecessarily on every digitally generated PDF.

## 10.2 Resume information extraction

Extract structured information such as:

- Personal details
- Professional summary
- Education
- Work experience
- Internships
- Projects
- Technical skills
- Certifications
- Achievements
- Publications
- Links

Use structured outputs from the LLM Gateway when semantic interpretation is required.

The LLM must not fabricate information that is absent from the source.

Extracted information must retain source evidence wherever practical, such as section names, page references or supporting text fragments.

## 10.3 Resume quality analysis

Analyze:

- Content completeness
- Clarity
- Relevance
- Skill presentation
- Project descriptions
- Experience descriptions
- Achievement specificity
- Formatting consistency
- Role alignment
- ATS readability indicators

Provide actionable feedback.

Do not claim that a proprietary score is an actual ATS score.

Make every score transparent, versioned and tied to defined evaluation criteria.

## 10.4 User verification

After extraction, show users a review interface.

Users must be able to:

- Correct their name
- Correct education details
- Correct skills
- Edit project descriptions
- Add missing experience
- Remove incorrect information
- Confirm the normalized profile

Only verified information should be treated as candidate-confirmed information.

---

# 11. SKILL INTELLIGENCE AND GAP ANALYSIS

Build a normalized skill taxonomy.

The system should identify skills from:

- Resumes
- Candidate profiles
- Projects
- Education
- Job descriptions
- Interview responses
- User-assigned assessments

Normalize spelling variants and aliases.

Distinguish between:

- Required skills
- Preferred skills
- Candidate-declared skills
- Resume-extracted skills
- Assessed skills
- Verified skills

## 11.1 Skill gap analysis

For a selected target role or job:

1. Identify required skills.
2. Identify preferred skills.
3. Map candidate skills to canonical skills.
4. Compare skill coverage.
5. Identify missing skills.
6. Distinguish critical and optional gaps.
7. Assess evidence quality.
8. Generate recommendations.

Do not label a skill as completely missing solely because a resume omitted a keyword.

## 11.2 Learning recommendations

Generate practical recommendations:

- Concepts to learn
- Projects to build
- Exercises to complete
- Documentation to study
- Interview topics to practice

Use real, verified learning resources where links are included.

Do not fabricate URLs or course titles.

---

# 12. JOB DISCOVERY SYSTEM

Create an extensible job-source integration architecture.

Possible sources may include:

- Official job APIs
- Employer career pages
- Licensed job feeds
- Permitted public job datasets
- User-submitted job links

Do not violate terms of service, robots policies, rate limits or applicable laws.

Do not assume that every job board allows automated scraping.

Keep each source integration independent.

Every job should record its source and retrieval time.

## 12.1 Job ingestion

Support:

- Scheduled ingestion
- Incremental updates
- Duplicate detection
- Job normalization
- Expired job detection
- Source failure handling
- Retry policies
- Rate limiting

Do not blindly ingest duplicates.

Use a normalized job identity based on available source identifiers and canonical fields.

Where an external source has no supported API or reliable ingestion route, mark it as a prototype requirement instead of inventing a working integration.

## 12.2 Job filters

Support:

- Role
- Skills
- Experience
- Location
- Remote/hybrid/on-site
- Employment type
- Salary range
- Fresh graduate opportunities
- Internship opportunities
- Company

---

# 13. EXPLAINABLE HYBRID JOB MATCHING ENGINE

Build a real ranking system.

Do not let an LLM simply return a made-up compatibility percentage.

Use a hybrid retrieval and ranking system.

Potential signals:

- Exact skill overlap
- Normalized skill overlap
- Semantic similarity
- Required skill coverage
- Preferred skill coverage
- Experience alignment
- Seniority alignment
- Location preferences
- Employment type preferences
- Education requirements where relevant

A possible architecture:

1. Candidate profile normalization.
2. Job normalization.
3. Required-skill extraction.
4. Candidate embedding generation.
5. Job embedding generation.
6. Vector similarity retrieval.
7. PostgreSQL full-text retrieval.
8. Exact and normalized skill matching.
9. Candidate-job reranking.
10. Explanation generation.

Use Reciprocal Rank Fusion or another justified retrieval fusion approach where suitable.

Make matching algorithm weights configurable and versioned.

Evaluate the ranking algorithm using a representative dataset before choosing final weights.

The result must include an explanation such as:

- Matching skills
- Missing critical skills
- Relevant experience
- Role alignment
- Location compatibility

Do not use sensitive personal characteristics in hiring compatibility scoring.

Do not present model-generated judgments as objective hiring decisions.

---

# 14. AI INTERVIEW SYSTEM

Build an AI mock interview experience using LiveKit.

Express owns:

- Interview session creation
- Authentication
- Candidate authorization
- Interview configuration
- Session metadata
- Question plans
- Evaluation records
- Reports

LiveKit handles real-time audio/video communication.

A dedicated agent process should join the LiveKit room as an interviewer participant.

Use the appropriate official LiveKit SDK and agent framework based on current documented capabilities.

A Python agent may be used where the real-time audio processing ecosystem provides a clear advantage.

## 14.1 Interview types

Support:

- Technical interviews
- HR interviews
- Behavioral interviews
- Role-specific interviews
- Resume-based interviews
- Project-based interviews
- Job-description-based interviews

## 14.2 Interview creation

Candidate selects:

- Interview type
- Target role
- Difficulty
- Duration
- Target job, if applicable
- Relevant resume or projects

The system creates an interview plan.

Questions should be grounded in the candidate's actual information and the target role.

## 14.3 Adaptive interviewer

The interviewer should:

1. Ask a clear question.
2. Listen to the candidate's answer.
3. Process the answer.
4. Determine whether clarification is needed.
5. Ask a relevant follow-up.
6. Move to the next planned topic when appropriate.

Avoid repetitive generic questions.

Maintain session context.

## 14.4 Interview evaluation

Evaluate responses using a transparent rubric.

Possible dimensions:

- Technical correctness
- Conceptual clarity
- Problem-solving
- Reasoning
- Communication
- Completeness
- Relevance
- Depth

Provide evidence from the actual response.

Separate automated evaluation from verified factual outcomes.

Do not infer emotion, confidence, honesty, personality or hiring suitability from facial expressions or other biometric signals.

Do not use facial emotion recognition.

Clearly disclose the AI interviewer to the candidate.

Obtain explicit consent for audio/video processing.

Do not retain raw video by default. Any media retention must be explicit, justified, configurable and subject to deletion controls.

---

# 15. INTERVIEW REPORTS

Generate a detailed report containing:

- Overall performance summary
- Question-by-question feedback
- Strengths
- Weaknesses
- Technical gaps
- Communication feedback
- Suggested improvements
- Relevant study topics
- Recommended follow-up practice

The report must reference the relevant interview session.

Avoid generic feedback that could apply to every candidate.

Reports must be tied to a rubric version.

---

# 16. PERSONALIZED CAREER ROADMAP

Generate roadmaps using the shared candidate data model.

Inputs:

- Candidate profile
- Resume analysis
- Skill gaps
- Target job
- Target role
- Interview feedback
- Candidate preferences
- Existing progress

Roadmap structure:

- Learning milestones
- Skill-development tasks
- Projects
- Interview practice
- Revision tasks
- Suggested resources
- Target dates
- Progress indicators

Users must be able to:

- Complete tasks
- Edit tasks
- Reschedule milestones
- Add custom activities
- Regenerate a roadmap
- Track improvement over time

Regenerating a roadmap must not silently erase previous progress.

Provide historical versions.

---

# 17. APPLICATION TRACKER

Build a persistent application management system.

A candidate can:

- Save jobs
- Mark a job as applied
- Add application dates
- Track interview stages
- Add recruiter details where provided
- Record notes
- Record offers
- Record rejection or withdrawal

Track application events.

Provide dashboard analytics based on real application data.

Do not show fake statistics.

---

# 18. LLM GATEWAY DESIGN

Implement a provider-independent LLM abstraction in TypeScript.

Suggested architecture:

```text
integrations/llm/
│
├── gateway/
│   ├── llm-gateway.ts
│   ├── provider-registry.ts
│   ├── model-registry.ts
│   └── capability-registry.ts
│
├── providers/
│   ├── openai/
│   ├── gemini/
│   ├── anthropic/
│   └── openrouter/
│
├── schemas/
├── prompts/
├── usage/
└── errors/
```

The gateway must expose application-level operations instead of exposing raw provider SDKs to all domain modules.

Examples:

- `analyzeResume()`
- `extractStructuredResumeData()`
- `generateInterviewQuestions()`
- `evaluateInterviewAnswer()`
- `generateCareerRoadmap()`
- `generateSkillRecommendations()`

Support:

- Model capability validation
- Provider-specific request translation
- Structured output validation
- Usage tracking
- Cost estimation
- Timeout management
- Retries
- Provider failure handling
- Idempotency where suitable
- Prompt versioning
- Evaluation datasets

Never trust LLM output without validation.

Never place API keys in frontend code.

Do not send private candidate data to third-party providers unnecessarily.

Use data minimization and provider-specific privacy settings.

Do not make every API request invoke an LLM. Use deterministic algorithms for calculations and structured operations whenever possible.

---

# 19. API ARCHITECTURE

Use versioned REST APIs.

Base path:

`/api/v1`

Use Express 5 routing.

Keep controllers thin.

Use dedicated service and repository logic.

Validate all request bodies, query parameters and path parameters using Zod.

Use consistent response structures.

Example success response:

```json
{
  "success": true,
  "data": {},
  "meta": {}
}
```

Example error response:

```json
{
  "success": false,
  "error": {
    "code": "RESOURCE_NOT_FOUND",
    "message": "The requested resource was not found"
  }
}
```

Use appropriate HTTP status codes.

Do not expose internal stack traces or secrets.

## 19.1 Suggested API endpoints

### Authentication and profile

- `GET /api/v1/auth/me`
- `GET /api/v1/users/me`
- `PATCH /api/v1/users/me`
- `GET /api/v1/profile`
- `PATCH /api/v1/profile`
- `GET /api/v1/profile/completion`

### Onboarding

- `GET /api/v1/onboarding`
- `PUT /api/v1/onboarding`
- `POST /api/v1/onboarding/complete`

### Education and experience

- `GET /api/v1/education`
- `POST /api/v1/education`
- `PATCH /api/v1/education/:id`
- `DELETE /api/v1/education/:id`

- `GET /api/v1/experience`
- `POST /api/v1/experience`
- `PATCH /api/v1/experience/:id`
- `DELETE /api/v1/experience/:id`

- `GET /api/v1/projects`
- `POST /api/v1/projects`
- `PATCH /api/v1/projects/:id`
- `DELETE /api/v1/projects/:id`

### Resume management

- `POST /api/v1/resumes/upload-url`
- `POST /api/v1/resumes/confirm-upload`
- `GET /api/v1/resumes`
- `GET /api/v1/resumes/:id`
- `DELETE /api/v1/resumes/:id`
- `POST /api/v1/resumes/:id/analyze`
- `GET /api/v1/resumes/:id/analysis`
- `GET /api/v1/resumes/:id/processing-status`
- `PATCH /api/v1/resumes/:id/extracted-data`

### Skills

- `GET /api/v1/skills`
- `GET /api/v1/skills/me`
- `PUT /api/v1/skills/me`
- `GET /api/v1/skills/gaps`
- `POST /api/v1/skills/assessments`
- `GET /api/v1/skills/assessments`

### Jobs

- `GET /api/v1/jobs`
- `GET /api/v1/jobs/:id`
- `GET /api/v1/jobs/recommended`
- `GET /api/v1/jobs/:id/match`
- `POST /api/v1/jobs/:id/save`
- `DELETE /api/v1/jobs/:id/save`
- `GET /api/v1/saved-jobs`

### Applications

- `GET /api/v1/applications`
- `POST /api/v1/applications`
- `GET /api/v1/applications/:id`
- `PATCH /api/v1/applications/:id`
- `POST /api/v1/applications/:id/events`
- `DELETE /api/v1/applications/:id`

### Interviews

- `POST /api/v1/interviews`
- `GET /api/v1/interviews`
- `GET /api/v1/interviews/:id`
- `POST /api/v1/interviews/:id/start`
- `POST /api/v1/interviews/:id/end`
- `GET /api/v1/interviews/:id/report`
- `GET /api/v1/interviews/:id/transcript`
- `POST /api/v1/interviews/:id/livekit-token`

### Roadmaps

- `GET /api/v1/roadmaps`
- `POST /api/v1/roadmaps/generate`
- `GET /api/v1/roadmaps/:id`
- `PATCH /api/v1/roadmaps/:id`
- `POST /api/v1/roadmaps/:id/tasks`
- `PATCH /api/v1/roadmaps/:id/tasks/:taskId`
- `POST /api/v1/roadmaps/:id/tasks/:taskId/complete`

### Dashboard

- `GET /api/v1/dashboard/overview`
- `GET /api/v1/dashboard/activity`
- `GET /api/v1/dashboard/progress`

### System

- `GET /health`
- `GET /ready`
- `GET /api/v1/health`

These are proposed contracts. Inspect the actual frontend before finalizing route payloads.

---

# 20. FRONTEND-BACKEND INTEGRATION

The existing frontend must use the real Express API.

Implement a reusable API client.

The API client must support:

- Base URL configuration
- Authentication token attachment
- JSON requests
- Multipart uploads where required
- Error normalization
- Timeout handling
- Typed responses
- Request cancellation where appropriate

Use TanStack Query for:

- Fetching server data
- Caching
- Mutations
- Invalidations
- Loading states
- Error states
- Refetching

Use Zod schemas for form validation.

Share safe DTO schemas through `packages/contracts` when appropriate.

Do not import Prisma models or generated Prisma Client code into the browser.

The frontend should never query PostgreSQL directly.

Preserve existing component designs and connect each route to the matching backend capability.

Replace hardcoded demo values with real API responses as each module becomes functional.

For unfinished capabilities, show explicit loading, empty, unavailable or processing states rather than pretending that the operation succeeded.

---

# 21. SECURITY REQUIREMENTS

Security must be part of the initial architecture.

Implement:

- Clerk token verification
- User-scoped authorization
- Strict CORS allowlist
- Helmet security headers
- Rate limiting
- Request validation
- Secure error handling
- Environment-based secrets
- Parameterized SQL
- Safe file upload validation
- Signed file access URLs
- Service-to-service authentication
- Sensitive-data redaction
- Audit logging for important operations
- Safe dependency management
- Production HTTPS
- Database connection security

Prevent:

- Broken object-level authorization
- IDOR vulnerabilities
- SQL injection
- Cross-site scripting
- Unsafe file uploads
- Authentication bypass
- Token leakage
- Excessive API usage
- Unrestricted resource consumption

Never trust user IDs, file IDs, interview IDs or roadmap IDs from the client without verifying ownership.

All sensitive operations must verify that the authenticated user owns the relevant resource or has explicit permission.

## Privacy requirements

Candidate resumes and interview data are sensitive.

Implement:

- Data minimization
- Explicit AI processing disclosure
- Consent tracking
- Retention policies
- User data export
- Account and data deletion
- Secure storage
- Access controls
- Provider data minimization

Do not store raw interview video by default.

Do not implement emotion recognition, facial-expression-based evaluation or biometric hiring scores.

Provide understandable explanations for automated candidate assessments.

Design for applicable privacy requirements, including India's DPDP framework and other relevant jurisdictions.

---

# 22. BACKGROUND JOBS

Use BullMQ and Redis.

Create dedicated queues where appropriate:

- `resume-processing`
- `resume-analysis`
- `embedding-generation`
- `job-ingestion`
- `job-matching`
- `interview-report-generation`
- `roadmap-generation`
- `notification-delivery`

Not every queue must be created on day one.

Each job must support:

- Unique job identity
- Input validation
- Retry policy
- Exponential backoff where appropriate
- Failure handling
- Processing status
- Bounded concurrency
- Timeout policy
- Idempotency
- Structured logging

Avoid putting large documents or full resume text in Redis job payloads.

Use database records and object-storage keys as references.

---

# 23. OBSERVABILITY AND MONITORING

Add structured logging.

Use request IDs and trace IDs.

Track:

- API latency
- API error rates
- Database errors
- Database query performance
- Queue depth
- Job duration
- Retry counts
- Failed jobs
- Python processing duration
- LLM provider latency
- Token usage
- Estimated AI cost
- Storage failures

Use Sentry for error monitoring.

Introduce OpenTelemetry traces where practical.

Never log secrets or unnecessary candidate data.

Add health and readiness checks.

---

# 24. TESTING STRATEGY

Do not consider a module complete merely because the application compiles.

## Backend testing

Use:

- Vitest or the chosen compatible TypeScript test runner
- Supertest for Express API testing
- Test PostgreSQL database
- Redis test environment
- Mock external providers where appropriate

Test:

- Authentication
- Authorization
- Input validation
- Database relations
- Transactions
- User data isolation
- File ownership
- Queue behavior
- Failure paths
- Retry behavior
- Error responses

## Python testing

Use pytest.

Test:

- PDF extraction
- DOCX extraction
- OCR fallback
- Invalid documents
- Malformed extraction
- Structured output validation
- Processing timeouts
- Empty documents
- Large documents

## Frontend testing

Use:

- Playwright for end-to-end testing
- React Testing Library where useful

Test:

- Authentication
- Onboarding
- Resume upload
- Resume review
- Job discovery
- Saving jobs
- Application updates
- Interview creation
- Roadmap task completion

## AI evaluation

Build evaluation datasets for:

- Resume extraction accuracy
- Skill extraction accuracy
- Job matching relevance
- Interview feedback consistency
- Roadmap usefulness

Measure factual correctness and failure cases.

Do not rely exclusively on an LLM to judge another LLM.

Use deterministic test cases for scoring calculations.

---

# 25. DEPLOYMENT ARCHITECTURE

The target deployment is:

**Frontend**
- Vercel
- Existing Next.js application

**Primary API**
- Express Docker service

**Background worker**
- Separate Node.js worker process using the same backend codebase

**AI processing**
- Separate FastAPI Docker service
- Dedicated process capacity for CPU-intensive work

**Database**
- Neon PostgreSQL
- pgvector extension

**Cache and jobs**
- Managed Redis or a reliable Redis-compatible service

**File storage**
- Neon Object Storage with a private bucket scoped to the application branch

**Real-time interviews**
- LiveKit infrastructure
- Dedicated agent process

The following environments should be supported:

- Local development
- Testing
- Staging
- Production

Create Dockerfiles for the services.

Create a Docker Compose setup for local infrastructure.

Do not assume that Vercel is suitable for persistent workers or long-running OCR processing.

Keep services independently deployable.

---

# 26. ENVIRONMENT CONFIGURATION

Create `.env.example` files with documented variable names.

Do not commit real credentials.

Expected configuration categories include:

### API

- `NODE_ENV`
- `PORT`
- `API_BASE_URL`
- `WEB_URL`
- `DATABASE_URL`
- `DIRECT_DATABASE_URL`
- `REDIS_URL`

### Authentication

- `CLERK_SECRET_KEY`
- `CLERK_PUBLISHABLE_KEY`
- `CLERK_JWT_KEY`, if the selected verification approach requires it
- `CLERK_WEBHOOK_SECRET`

### Storage

- `AWS_ACCESS_KEY_ID` (Neon storage credential token ID)
- `AWS_SECRET_ACCESS_KEY` (Neon storage credential secret)
- `AWS_ENDPOINT_URL_S3` (endpoint for the configured Neon branch)
- `AWS_REGION`
- `NEON_STORAGE_BUCKET` (private bucket created on that branch)

### AI

- `OPENAI_API_KEY`
- `GEMINI_API_KEY`
- `ANTHROPIC_API_KEY`
- `OPENROUTER_API_KEY`

### Python service

- `PYTHON_SERVICE_URL`
- `PYTHON_SERVICE_SECRET`
- `PYTHON_PROCESSING_TIMEOUT`

### LiveKit

- `LIVEKIT_URL`
- `LIVEKIT_API_KEY`
- `LIVEKIT_API_SECRET`

### Observability

- `SENTRY_DSN`
- OpenTelemetry exporter configuration where required

Use runtime schema validation for environment variables.

Fail fast when required production configuration is missing.

Do not expose server-side environment variables through `NEXT_PUBLIC_` unless they are intentionally public.

Keep secrets out of logs.

---

# 27. IMPLEMENTATION PHASES

Implement the project in incremental, verifiable phases.

Do not attempt to generate the entire application in one uncontrolled code change.

## PHASE 0 — Repository audit and architecture validation

Tasks:

1. Inspect the repository.
2. Identify the current branch.
3. Inspect root package configuration.
4. Inspect Turborepo tasks.
5. Inspect the frontend routes.
6. Inspect the existing authentication flow.
7. Identify mock data.
8. Identify incomplete features.
9. Identify existing API integrations, if any.
10. Review the current frontend deployment assumptions.
11. Produce an architecture map.
12. Identify missing infrastructure.

Deliverables:

- Repository audit
- Current architecture summary
- Proposed backend integration plan
- Dependency compatibility report
- Initial implementation checklist

Do not make unnecessary changes to the frontend during this phase.

## PHASE 1 — Infrastructure and database foundation

Tasks:

1. Create `apps/api`.
2. Set up Express 5 and TypeScript.
3. Configure Node.js runtime.
4. Integrate the API into Turborepo.
5. Set up Prisma 7 stable.
6. Configure the required PostgreSQL driver adapter.
7. Configure Neon connection support.
8. Configure local PostgreSQL with pgvector.
9. Configure Redis.
10. Create Docker Compose.
11. Configure environment validation.
12. Create the initial Prisma schema.
13. Create the first migration.
14. Create a reusable Prisma Client instance.
15. Add database connection checks.
16. Add health and readiness endpoints.

Initial models:

- User
- UserProfile
- UserPreference
- Education
- Experience
- Project
- Skill
- UserSkill

Deliverables:

- Working Express API
- Working PostgreSQL connection
- Prisma Client generated
- Successful migration
- Working database query
- Local infrastructure instructions

Acceptance criteria:

A local developer can start the infrastructure, run migrations, start Express and create/retrieve a candidate profile.

## PHASE 2 — Authentication and onboarding

Tasks:

1. Integrate Clerk with the existing Next.js application.
2. Preserve the existing authentication UI.
3. Implement real sign-up and sign-in actions.
4. Implement backend session validation.
5. Provision internal users.
6. Synchronize user records.
7. Implement protected API routes.
8. Implement ownership checks.
9. Persist onboarding data.
10. Connect education, experience and project forms.
11. Implement profile completion.

Acceptance criteria:

A candidate can register, authenticate, complete onboarding, reload the application and retrieve the same persisted profile.

## PHASE 3 — Resume management and document processing

Tasks:

1. Create a private Neon Object Storage bucket on the application branch and configure its CORS policy for the web origin.
2. Implement secure upload authorization.
3. Implement upload confirmation.
4. Save resume metadata.
5. Implement resume versioning.
6. Create BullMQ resume processing jobs.
7. Create the Python FastAPI service.
8. Implement PDF extraction.
9. Implement DOCX extraction.
10. Implement OCR fallback.
11. Implement structured extraction.
12. Create resume analysis.
13. Implement candidate verification.
14. Persist corrected information.

Acceptance criteria:

A candidate uploads a PDF or DOCX, views processing status, reviews extracted details, corrects the result and saves a normalized profile.

## PHASE 4 — Skills and resume intelligence

Tasks:

1. Build the canonical skill taxonomy.
2. Build alias normalization.
3. Extract resume skills.
4. Store evidence and provenance.
5. Implement resume quality analysis.
6. Implement missing-skill detection.
7. Implement target-role skill gap analysis.
8. Build actionable recommendations.

Acceptance criteria:

The candidate can see real resume-derived skills and explainable skill gaps.

## PHASE 5 — Job discovery and matching

Tasks:

1. Build normalized company and job models.
2. Create source integration interfaces.
3. Implement at least one permitted job ingestion path.
4. Build deduplication.
5. Build job search and filters.
6. Add pgvector embedding support.
7. Add semantic retrieval.
8. Add PostgreSQL full-text search.
9. Build hybrid matching.
10. Build matching explanations.
11. Implement saved jobs.
12. Connect the existing Job Finder UI.

Acceptance criteria:

A candidate can browse real or clearly labeled test jobs, filter opportunities, save jobs and view explainable matches.

Do not present synthetic jobs as real vacancies.

## PHASE 6 — Applications

Tasks:

1. Implement application records.
2. Implement application status transitions.
3. Implement application event history.
4. Implement notes.
5. Connect the existing Application Tracker.
6. Add dashboard application analytics.

Acceptance criteria:

Application status and event history remain correct after reload and across sessions.

## PHASE 7 — Interview system

Tasks:

1. Configure LiveKit.
2. Implement interview session creation.
3. Implement interview configurations.
4. Implement question planning.
5. Integrate the LLM Gateway.
6. Implement session token generation.
7. Create the real-time AI interviewer.
8. Implement adaptive questions.
9. Store transcripts and responses.
10. Implement rubric-based evaluation.
11. Generate interview reports.
12. Implement interview history.
13. Add consent and retention controls.

Acceptance criteria:

A candidate can complete a real-time mock interview, access the report and review the session history.

## PHASE 8 — Career roadmap

Tasks:

1. Build roadmap generation.
2. Use profile and skill-gap information.
3. Use interview feedback.
4. Generate milestones and tasks.
5. Persist roadmap versions.
6. Implement task progress.
7. Support user edits.
8. Connect the Career Roadmap UI.

Acceptance criteria:

A candidate can generate a personalized roadmap, complete tasks and retain historical progress.

## PHASE 9 — Dashboard integration

Tasks:

1. Implement the dashboard overview API.
2. Connect real resume statistics.
3. Connect skills data.
4. Connect saved jobs.
5. Connect applications.
6. Connect interview statistics.
7. Connect roadmap progress.
8. Remove hardcoded values where real data is available.
9. Add empty states and error states.

Acceptance criteria:

All dashboard metrics are derived from real candidate data.

## PHASE 10 — Production hardening

Tasks:

1. Complete test coverage for critical workflows.
2. Perform authorization and data-isolation testing.
3. Review upload security.
4. Review SQL migrations.
5. Add structured logging.
6. Add Sentry.
7. Add traces and metrics.
8. Add resource limits.
9. Review API rate limits.
10. Review database indexes.
11. Review Redis job retention.
12. Configure staging and production.
13. Add CI/CD.
14. Document backup and restore procedures.
15. Document operational recovery.

Acceptance criteria:

A reproducible deployment exists with documented configuration, health checks, migration procedure, backups, monitoring and recovery steps.

---

# 28. DEVELOPMENT WORKFLOW AND RULES

Follow these engineering rules throughout the project.

## 28.1 Inspect before changing

Before editing any file:

- Read the relevant existing code.
- Understand its dependencies.
- Identify its callers.
- Check existing conventions.
- Determine whether a reusable component or utility already exists.

Do not blindly overwrite files.

## 28.2 Implement complete vertical slices

Prefer completing one end-to-end workflow over creating many disconnected abstractions.

For example:

- API route
- Authentication
- Validation
- Business logic
- Database persistence
- Tests
- Frontend integration
- Error and loading states

A feature is not complete just because its endpoint exists.

## 28.3 Dependency management

Use Bun consistently for the JavaScript monorepo.

Use the existing lockfile.

Do not introduce npm or pnpm lockfiles.

Use uv for Python dependency management.

Pin compatible stable dependencies.

Do not install prerelease versions simply because they are the newest published package.

Check official documentation and package compatibility before adding major versions.

Use Prisma ORM 7 stable unless the project owner explicitly approves a migration to a newer stable major release.

Prisma ORM 7 uses ESM and requires the appropriate database driver adapter for direct PostgreSQL connections.

Do not install Prisma release candidates by accident.

## 28.4 Database integrity

- Do not reset databases casually.
- Do not delete migrations.
- Do not use unsafe production schema synchronization.
- Do not create a second source of truth for candidate data.
- Use transactions when operations span multiple tables.
- Test constraints and relationships.
- Keep ownership checks mandatory.

## 28.5 Error handling

Use centralized error handling in Express.

Define application error classes or typed error codes.

Return useful client-safe messages.

Preserve detailed internal diagnostic logs without exposing private implementation details.

Handle provider timeouts and temporary service failures.

## 28.6 Code quality

- Use strict TypeScript.
- Avoid `any` unless justified and isolated.
- Avoid giant controller files.
- Avoid giant service files.
- Avoid circular dependencies.
- Avoid duplicated business logic.
- Prefer clear function and module boundaries.
- Add meaningful comments only where they explain non-obvious behavior.
- Use consistent naming.
- Keep modules testable.
- Avoid unnecessary abstractions.

## 28.7 No fake functionality

Never claim an integration is complete when it is only mocked.

Use test fixtures only in explicit development or testing environments.

Clearly distinguish:

- Real API data
- User-provided data
- Synthetic demo data
- AI-generated recommendations
- Unverified external information

Do not show fabricated job vacancies, interview history, scores or analytics as real candidate records.

---

# 29. DOCUMENTATION REQUIREMENTS

Maintain clear project documentation.

Create or update:

- Root README
- Architecture overview
- Local setup guide
- Environment configuration guide
- Database setup guide
- Prisma migration guide
- API documentation
- Python service documentation
- Background job documentation
- Storage documentation
- Authentication documentation
- Deployment guide
- Troubleshooting guide
- Security and privacy notes

Document:

- How to install dependencies
- How to start local PostgreSQL

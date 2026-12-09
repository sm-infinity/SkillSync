# Background jobs

SkillSync uses BullMQ with Redis for resume processing. Job ingestion runs as a separate long-running worker and can be enabled independently.

## Resume processing

The API validates a confirmed upload, creates a durable `ResumeProcessingJob` record, and enqueues work. The resume worker obtains a short-lived signed object URL, calls the private FastAPI document service, stores extracted pages and provenance in PostgreSQL, and updates processing state. Redis queue state is not the only record of a resume's status. The candidate can retry failed processing from the resume library.

Configure API `REDIS_URL`, `PYTHON_SERVICE_URL`, `PYTHON_SERVICE_SECRET`, and private storage. Configure the Python service with the same internal secret and allowed storage hostname. Start the stack with:

```sh
docker compose up -d --build ai-service resume-worker
```

## Job ingestion

The ingestion worker imports Remote OK listings every six hours. Optional public Greenhouse boards can be added through `GREENHOUSE_BOARD_TOKENS` (comma-separated board slugs) and sync hourly. It uses API database, Redis, and LLM configuration for matching embeddings where enabled.

Start it with:

```sh
docker compose --profile job-ingestion up -d --build job-ingestion-worker
```

Or run `bun run worker:jobs` from `apps/api` after configuring the API environment. The worker's initial sync is scheduled at startup. Listings are only exposed as active when recently verified; check source health and ingestion logs if search is empty.

Queue counts are logged periodically. For Redis recovery and worker restart order, see the [operations runbook](operations.md#redis-and-worker-recovery). Avoid deleting active queue data during routine recovery; use persisted resume state and the UI retry action to recover failed work.

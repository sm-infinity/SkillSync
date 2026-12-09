# SkillSync documentation

Start with the [root README](../README.md) for the workspace overview and quick start.

| Guide | Contents |
| --- | --- |
| [Architecture](architecture.md) | Services, identity and data flows, domain boundaries |
| [Local setup](local-setup.md) | Dependencies, local services, first run |
| [Environment configuration](environment-configuration.md) | Environment files, variables, secrets and origins |
| [Database and migrations](../apps/api/README.md#database-changes) | PostgreSQL, pgvector, Prisma client and migration workflow |
| [API](../apps/api/README.md) | API routes, authentication, runtime scripts and integrations |
| [Python document service](../apps/ai-service/README.md) | Internal document extraction service |
| [Background jobs](background-jobs.md) | Resume and job ingestion queues and workers |
| [Storage](../apps/api/README.md#local-setup) | Private S3-compatible resume storage and upload flow |
| [Authentication](authentication.md) | Clerk setup, session flow and access boundaries |
| [Deployment](deployment.md) | Service deployment, migration order and readiness |
| [Troubleshooting](troubleshooting.md) | Common local and service failures |
| [Security and privacy](security-and-privacy.md) | Data handling, consent, credentials and account deletion |
| [Operations](operations.md) | Backup, restore, recovery and monitoring |

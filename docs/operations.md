# Operations and recovery

## Database connection roles

The API uses `DATABASE_URL` for pooled application traffic. Prisma migration commands use `DIRECT_DATABASE_URL` when it is configured, falling back to `DATABASE_URL` only for local databases that do not have a separate direct endpoint. Both URLs must target the same database branch.

Keep these values in the deployment secret manager. The commands below expect the selected URL to be exported in the shell; do not paste credentials into command history or commit them.

## PostgreSQL backup

Take a custom-format PostgreSQL dump before applying a migration and on the database provider's scheduled backup cadence. Use PostgreSQL 18 client tools for the current PostgreSQL 18 database. Store the dump and checksum in encrypted storage outside the database provider and account. Apply retention in that backup location.

```sh
export SKILLSYNC_BACKUP_DATABASE_URL="$DIRECT_DATABASE_URL"
backup_file="skillsync-$(date -u +%Y%m%dT%H%M%SZ).dump"
pg_dump --format=custom --no-owner --no-acl \
  --file "$backup_file" "$SKILLSYNC_BACKUP_DATABASE_URL"
sha256sum "$backup_file" > "$backup_file.sha256"
```

Do not treat a successful dump command as proof that a backup is recoverable. Run the restore procedure into an isolated database branch at least monthly and before a major schema release.

## PostgreSQL restore

Restore into a new, empty Neon branch or isolated PostgreSQL database. Keep the affected production database untouched until the recovered branch has passed verification and an operator has selected it for recovery.

```sh
export SKILLSYNC_RESTORE_DATABASE_URL="<direct URL for the empty recovery database>"
sha256sum --check "$backup_file.sha256"
pg_restore --exit-on-error --single-transaction --no-owner --no-acl \
  --dbname "$SKILLSYNC_RESTORE_DATABASE_URL" "$backup_file"
```

Check the restored application schema and migration contract from `apps/api`:

```sh
DIRECT_DATABASE_URL="$SKILLSYNC_RESTORE_DATABASE_URL" \
DATABASE_URL="$SKILLSYNC_RESTORE_DATABASE_URL" \
bunx prisma migration status

psql "$SKILLSYNC_RESTORE_DATABASE_URL" -v ON_ERROR_STOP=1 \
  -c 'SELECT count(*) FROM public."User"' \
  -c "SELECT extname FROM pg_extension WHERE extname = 'vector'" \
  -c 'SELECT count(*) FROM public."Resume"'
```

Compare these results with the recovery point, check `/ready` against the restored database, and verify that the application can read a test account before switching traffic. Follow the deployment platform's documented branch or connection cutover procedure; do not point production at an unverified restore.

## Resume object recovery

PostgreSQL backups do not include resume binaries in the configured object store. Configure a separate encrypted S3-compatible backup destination and a scheduled job with read access to the private application bucket and write access to that destination. Keep the backup credentials out of the API and processing-service environments. Preserve object keys exactly: `ResumeVersion.objectKey` is the reference used by the application and document processor.

For a database point-in-time restore, restore the corresponding object snapshot before reopening resume download or processing. If a database recovery point refers to an object that is unavailable, leave that resume marked unavailable and restore the object from the nearest usable backup; do not replace it with an unrelated file. Check the object inventory and test one restored download through the API before traffic is switched.

## Redis and worker recovery

Use a managed Redis service with persistence and provider backups enabled in hosted environments. Resume processing state is also recorded in `ResumeProcessingJob`; after a Redis incident, check the resume library for queued or failed items and use its analyze action to enqueue processing again. The job-ingestion worker schedules a fresh public-feed sync when it starts. Start the API, Redis, the `resume-worker`, the `ai-service`, and (if enabled) the `job-ingestion-worker` after the database is ready.

## Service recovery order

1. Restore or select the PostgreSQL recovery branch and verify its schema.
2. Restore the matching object backup and verify access to stored files.
3. Restore Redis from its provider backup, or start an empty Redis if its state is unavailable.
4. Start the private Python processing service and resume worker.
5. Start the API and confirm `/health` and `/ready`.
6. Start the public job-ingestion worker and, if configured, the LiveKit agent.
7. Verify authenticated profile, resume, job, application, and interview reads before opening the service to users.

The API exposes `/health` for process liveness and `/ready` for database and configured Redis readiness. A `503` from `/ready` indicates that a required dependency is unavailable; inspect the matching JSON error event for its service and error type. Sentry DSNs and provider credentials must be present in the deployment secret manager before enabling the corresponding service integrations.

API, worker, and Python processing-service stdout logs are JSON events. Use the API `requestId` and W3C `traceparent`-derived `traceId` to correlate request completion and error events with Sentry; resume worker IDs are propagated to Python extraction logs. Completion events include route template, status, and latency, without request or query contents. Database query events record duration only. Resume and job-ingestion workers report waiting, active, delayed, and failed queue counts once per minute. The processing service records extraction status, duration, and aggregate page and character counts without logging signed URLs or extracted text.

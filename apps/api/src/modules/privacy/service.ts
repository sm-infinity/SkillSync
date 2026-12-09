import { Pool } from 'pg';
import { clerkClient } from '@clerk/express';
import type { JobType } from 'bullmq';
import { env } from '../../config/env.js';
import { HttpError } from '../../lib/http.js';
import { createResumeDownloadUrl, deleteResumeObject } from '../../integrations/storage/s3-compatible.js';
import { getResumeQueue } from '../../queues/resume-processing.js';

const pool = new Pool({
  connectionString: env.databaseUrl,
  max: 2,
  connectionTimeoutMillis: 5_000,
  idleTimeoutMillis: 30_000,
  application_name: 'skillsync-api-privacy',
});

type Row = Record<string, unknown>;

async function jsonRows(table: string, column: string, value: string | string[]): Promise<Row[]> {
  if (Array.isArray(value) && value.length === 0) return [];
  const result = await pool.query<{ record: Row }>(
    `SELECT to_jsonb(t) AS record FROM "${table}" t WHERE t."${column}" = ANY($1::uuid[])`,
    [Array.isArray(value) ? value : [value]],
  );
  return result.rows.map(({ record }) => record);
}

async function joinedRows(table: string, join: string, predicate: string, value: string | string[]): Promise<Row[]> {
  if (Array.isArray(value) && value.length === 0) return [];
  const result = await pool.query<{ record: Row; related: Row | null }>(
    `SELECT to_jsonb(t) AS record, to_jsonb(r) AS related FROM "${table}" t ${join} WHERE ${predicate} = ANY($1::uuid[])`,
    [Array.isArray(value) ? value : [value]],
  );
  return result.rows.map(({ record, related }) => ({ ...record, related }));
}

/** Returns an account-scoped snapshot without exposing the Clerk internal user id. */
export async function exportUserData(userId: string) {
  const userResult = await pool.query<{ id: string; email: string; createdAt: Date; updatedAt: Date }>(
    'SELECT "id", "email", "createdAt", "updatedAt" FROM "User" WHERE "id" = $1::uuid',
    [userId],
  );
  const user = userResult.rows[0];
  if (!user) throw new HttpError(404, 'RESOURCE_NOT_FOUND', 'Account data was not found');

  const [profile, preferences, education, experience, projects, socialLinks, consents, userSkills, assessments,
    resumes, savedJobs, matches, applications, interviews, roadmaps, notifications, auditLogs, embeddings] = await Promise.all([
    jsonRows('UserProfile', 'userId', userId),
    jsonRows('UserPreference', 'userId', userId),
    jsonRows('Education', 'userId', userId),
    jsonRows('Experience', 'userId', userId),
    jsonRows('Project', 'userId', userId),
    jsonRows('SocialLink', 'userId', userId),
    jsonRows('UserConsent', 'userId', userId),
    joinedRows('UserSkill', 'JOIN "Skill" r ON r."id" = t."skillId"', 't."userId"', userId),
    jsonRows('SkillAssessment', 'userId', userId),
    jsonRows('Resume', 'userId', userId),
    joinedRows('SavedJob', 'JOIN "Job" r ON r."id" = t."jobId"', 't."userId"', userId),
    joinedRows('JobMatch', 'JOIN "Job" r ON r."id" = t."jobId"', 't."userId"', userId),
    jsonRows('Application', 'userId', userId),
    jsonRows('InterviewSession', 'userId', userId),
    jsonRows('Roadmap', 'userId', userId),
    jsonRows('Notification', 'userId', userId),
    jsonRows('AuditLog', 'userId', userId),
    jsonRows('EmbeddingRecord', 'userId', userId),
  ]);

  const resumeIds = resumes.map((row) => String(row['id']));
  const applicationIds = applications.map((row) => String(row['id']));
  const interviewIds = interviews.map((row) => String(row['id']));
  const roadmapIds = roadmaps.map((row) => String(row['id']));

  const [resumeVersions, applicationEvents, applicationNotes, interviewConfigurations, interviewQuestions,
    interviewTranscripts, interviewEvaluations, interviewReports, roadmapMilestones, roadmapRecommendations] = await Promise.all([
    jsonRows('ResumeVersion', 'resumeId', resumeIds),
    jsonRows('ApplicationEvent', 'applicationId', applicationIds),
    jsonRows('ApplicationNote', 'applicationId', applicationIds),
    jsonRows('InterviewConfiguration', 'sessionId', interviewIds),
    jsonRows('InterviewQuestion', 'sessionId', interviewIds),
    jsonRows('InterviewTranscript', 'sessionId', interviewIds),
    jsonRows('InterviewEvaluation', 'sessionId', interviewIds),
    jsonRows('InterviewReport', 'sessionId', interviewIds),
    jsonRows('RoadmapMilestone', 'roadmapId', roadmapIds),
    jsonRows('RoadmapRecommendation', 'roadmapId', roadmapIds),
  ]);
  const versionIds = resumeVersions.map((row) => String(row['id']));
  const questionIds = interviewQuestions.map((row) => String(row['id']));
  const milestoneIds = roadmapMilestones.map((row) => String(row['id']));
  const [resumeProcessingJobs, resumeSections, resumeEntities, resumeAnalyses, resumeSkills,
    interviewResponses, roadmapTasks] = await Promise.all([
    jsonRows('ResumeProcessingJob', 'resumeId', resumeIds),
    jsonRows('ResumeSection', 'versionId', versionIds),
    jsonRows('ResumeExtractedEntity', 'versionId', versionIds),
    jsonRows('ResumeAnalysis', 'versionId', versionIds),
    joinedRows('ResumeSkill', 'JOIN "Skill" r ON r."id" = t."skillId"', 't."versionId"', versionIds),
    jsonRows('InterviewResponse', 'questionId', questionIds),
    jsonRows('RoadmapTask', 'milestoneId', milestoneIds),
  ]);
  const taskIds = roadmapTasks.map((row) => String(row['id']));
  const taskProgress = await jsonRows('TaskProgress', 'taskId', taskIds);
  const llmRequestsResult = await pool.query<{ record: Row; usage: Row | null }>(
    `SELECT to_jsonb(r) AS record, to_jsonb(u) AS usage
       FROM "LLMRequest" r
       LEFT JOIN "AIUsageRecord" u ON u."requestId" = r."id"
      WHERE r."metadata"->>'userId' = $1
         OR r."metadata"->>'resumeId' = ANY($2::text[])
         OR r."metadata"->>'interviewSessionId' = ANY($3::text[])
         OR r."metadata"->>'roadmapId' = ANY($4::text[])
      ORDER BY r."createdAt"`,
    [userId, resumeIds, interviewIds, roadmapIds],
  );
  const activeResumeIds = new Set(resumes.filter((resume) => resume['deletedAt'] === null).map((resume) => String(resume['id'])));
  const exportExpiresAt = new Date(Date.now() + 15 * 60_000).toISOString();
  const fileDownloads = await Promise.all(resumeVersions
    .filter((version) => activeResumeIds.has(String(version['resumeId'])))
    .map(async (version) => ({
      resumeId: version['resumeId'],
      versionId: version['id'],
      fileName: version['originalName'],
      mimeType: version['mimeType'],
      fileSize: version['fileSize'],
      downloadUrl: await createResumeDownloadUrl(
        String(version['objectKey']),
        String(version['originalName']),
        String(version['mimeType']),
        15 * 60,
      ),
      expiresAt: exportExpiresAt,
    })));
  const exportedVersions = resumeVersions.map(({ objectKey: _objectKey, extractedTextKey: _extractedTextKey, ...version }) => version);

  return {
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    account: user,
    profile: { profile, preferences, education, experience, projects, socialLinks, consents, skills: userSkills, assessments },
    resumes: { resumes, versions: exportedVersions, fileDownloads, processingJobs: resumeProcessingJobs, sections: resumeSections, extractedEntities: resumeEntities, analyses: resumeAnalyses, skills: resumeSkills },
    jobs: { saved: savedJobs, matches },
    applications: { applications, events: applicationEvents, notes: applicationNotes },
    interviews: {
      sessions: interviews,
      configurations: interviewConfigurations,
      questions: interviewQuestions,
      responses: interviewResponses,
      transcripts: interviewTranscripts,
      evaluations: interviewEvaluations,
      reports: interviewReports,
    },
    roadmaps: { roadmaps, milestones: roadmapMilestones, tasks: roadmapTasks, taskProgress, recommendations: roadmapRecommendations },
    notifications,
    auditLogs,
    embeddings,
    aiUsage: llmRequestsResult.rows.map(({ record, usage }) => ({ ...record, usage })),
  };
}

async function removePendingResumeJobs(resumeIds: string[]) {
  if (resumeIds.length === 0 || !env.redisUrl) return;
  const queue = getResumeQueue();
  const [active, waiting] = await Promise.all([
    queue.getJobs(['active'], 0, -1, true),
    queue.getJobs(['waiting', 'paused' as JobType, 'delayed', 'waiting-children', 'prioritized', 'completed', 'failed'], 0, -1, true),
  ]);
  const belongsToAccount = (job: (typeof active)[number]) => resumeIds.includes(String(job.data['resumeId']));
  if (active.some(belongsToAccount)) {
    throw new HttpError(409, 'RESUME_PROCESSING_IN_PROGRESS', 'A resume is still being processed. Wait for it to finish, then retry account deletion');
  }
  await Promise.all(waiting.filter(belongsToAccount).map((job) => job.remove()));
}

/** Deletes stored resume files, pending work, app data, and the matching Clerk identity. */
export async function deleteUserAccount(userId: string) {
  const owned = await pool.query<{ clerkUserId: string; resumeIds: string[]; objectKeys: string[] }>(
    `SELECT u."clerkUserId",
            COALESCE(array_agg(DISTINCT r."id") FILTER (WHERE r."id" IS NOT NULL), ARRAY[]::uuid[]) AS "resumeIds",
            COALESCE(array_agg(DISTINCT v."objectKey") FILTER (WHERE v."objectKey" IS NOT NULL), ARRAY[]::text[])
              || COALESCE(array_agg(DISTINCT v."extractedTextKey") FILTER (WHERE v."extractedTextKey" IS NOT NULL), ARRAY[]::text[]) AS "objectKeys"
       FROM "User" u
       LEFT JOIN "Resume" r ON r."userId" = u."id"
       LEFT JOIN "ResumeVersion" v ON v."resumeId" = r."id"
      WHERE u."id" = $1::uuid
      GROUP BY u."clerkUserId"`,
    [userId],
  );
  const account = owned.rows[0];
  if (!account) throw new HttpError(404, 'RESOURCE_NOT_FOUND', 'Account was not found');

  try {
    await removePendingResumeJobs(account.resumeIds);
  } catch (error) {
    if (error instanceof HttpError) throw error;
    throw new HttpError(503, 'QUEUE_UNAVAILABLE', 'Could not stop pending resume work. Retry account deletion');
  }
  try {
    for (const objectKey of account.objectKeys) await deleteResumeObject(objectKey);
  } catch {
    throw new HttpError(502, 'OBJECT_STORAGE_ERROR', 'Some resume files could not be deleted. Retry account deletion');
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const locked = await client.query<{ clerkUserId: string }>(
      'SELECT "clerkUserId" FROM "User" WHERE "id" = $1::uuid FOR UPDATE',
      [userId],
    );
    const clerkUserId = locked.rows[0]?.clerkUserId;
    if (!clerkUserId) throw new HttpError(404, 'RESOURCE_NOT_FOUND', 'Account was not found');

    // These global records contain account-specific identifiers in metadata and do not cascade from User.
    const [sessionIds, roadmapIds] = await Promise.all([
      thisOwnedIds(client, 'InterviewSession', userId),
      thisOwnedIds(client, 'Roadmap', userId),
    ]);
    await client.query(
      `DELETE FROM "LLMRequest"
        WHERE "metadata"->>'userId' = $1
           OR "metadata"->>'resumeId' = ANY($2::text[])
           OR "metadata"->>'interviewSessionId' = ANY($3::text[])
           OR "metadata"->>'roadmapId' = ANY($4::text[])`,
      [userId, account.resumeIds, sessionIds, roadmapIds],
    );
    // Audit logs use SET NULL on the user foreign key, so remove this account's records explicitly.
    await client.query('DELETE FROM "AuditLog" WHERE "userId" = $1::uuid', [userId]);

    try {
      await clerkClient.users.deleteUser(clerkUserId);
    } catch {
      throw new HttpError(502, 'IDENTITY_DELETE_FAILED', 'Clerk could not finish account deletion. Some resume files may already have been removed; retry later');
    }
    await client.query('DELETE FROM "User" WHERE "id" = $1::uuid', [userId]);
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

async function thisOwnedIds(client: import('pg').PoolClient, table: 'InterviewSession' | 'Roadmap', userId: string): Promise<string[]> {
  const result = await client.query<{ id: string }>(`SELECT "id" FROM "${table}" WHERE "userId" = $1::uuid`, [userId]);
  return result.rows.map(({ id }) => id);
}

export async function closePrivacyDatabase(): Promise<void> {
  await pool.end();
}

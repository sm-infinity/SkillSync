import { randomUUID, timingSafeEqual } from 'node:crypto';
import express, { type ErrorRequestHandler, type Request, type RequestHandler } from 'express';
import helmet from 'helmet';
import * as Sentry from '@sentry/node';
import { clerkMiddleware } from '@clerk/express';
import { z } from 'zod';
import { env } from './src/config/env.js';
import { forgetAuthenticatedUser, requireUser, syncAuthenticatedUser } from './src/integrations/clerk/auth.js';
import { HttpError } from './src/lib/http.js';
import { logEvent } from './src/lib/logger.js';
import { checkRedisReadiness } from './src/queues/redis-health.js';
import { getProfile, getProfileCompletion, saveOnboarding, updateProfile } from './src/modules/profiles/service.js';
import {
  createEducation, createExperience, createProject, deleteEducation, deleteExperience,
  deleteProject, listEducation, listExperience, listProjects, updateEducation,
  updateExperience, updateProject,
} from './src/modules/profiles/records.js';
import { db, prisma } from './src/prisma/db.js';
import { addApplicationNote, createApplication, deleteApplication, deleteApplicationNote, getActiveJob, listActiveJobs, listApplications, listSavedJobs, saveJob, unsaveJob, updateApplication } from './src/modules/jobs/service.js';
import { getDashboardOverview } from './src/modules/dashboard/service.js';
import { getCandidateJobMatch, recommendCompanies } from './src/modules/jobs/matching.js';
import { addRoadmapTask, editRoadmapTask, generateRoadmap, listRoadmaps, updateRoadmapMilestone, updateRoadmapTask } from './src/modules/roadmaps/service.js';
import { abandonInterview, beginInterview, completeInterview, createInterview, deleteInterview, getInterview, interviewDifficulties, interviewTypes, listInterviews, saveVoiceTranscript, submitInterviewAnswer } from './src/modules/interviews/service.js';
import { createInterviewVoiceConnection } from './src/integrations/livekit/voice.js';
import { analyzeResume, completeResumeUpload, confirmResumeEntity, createResumeUpload, deleteResume, dismissResumeEntity, generateResumeProfileExtraction, generateResumeQualityAnalysis, getResumeAnalysis, getResumeDownload, getResumeProcessingStatus, listResumes, withdrawResumeProfileExtraction, withdrawResumeQualityAnalysis } from './src/modules/resumes/service.js';
import { createSkillAssessment, getSkillGaps, listCandidateSkills, listSkillAssessments, replaceDeclaredSkills, searchSkills } from './src/modules/skills/service.js';
import { getFeatureProviderTargets } from './src/integrations/llm/gateway/provider-registry.js';
import { deleteUserAccount, exportUserData } from './src/modules/privacy/service.js';
import { listNotifications, markAllNotificationsRead, markNotificationRead } from './src/modules/notifications/service.js';
import { openApiDocument, registerOpenApiRequestSchemas } from './src/docs/openapi.js';

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', env.trustProxyHops);
const rateWindows = new Map<string, { startsAt: number; count: number }>();

// Clerk must run before other Express middleware so it can read cookies and auth headers.
app.use(clerkMiddleware({ publishableKey: env.clerkPublishableKey, authorizedParties: env.authorizedParties }));

app.use((req, res, next) => {
  const requestId = randomUUID();
  const parentTrace = req.get('traceparent');
  const parentTraceId = parentTrace?.match(/^00-([\da-f]{32})-[\da-f]{16}-0[01]$/i)?.[1];
  const traceId = parentTraceId && !/^0+$/.test(parentTraceId) ? parentTraceId.toLowerCase() : randomUUID().replaceAll('-', '');
  res.locals.requestId = requestId;
  res.locals.traceId = traceId;
  res.setHeader('x-request-id', requestId);
  res.setHeader('x-trace-id', traceId);
  const startedAt = performance.now();
  res.once('finish', () => {
    const statusCode = res.statusCode;
    const routePath = req.route?.path;
    logEvent(statusCode >= 500 ? 'error' : statusCode >= 400 ? 'warn' : 'info', 'api.request.completed', {
      requestId,
      traceId,
      method: req.method,
      route: typeof routePath === 'string' ? `${req.baseUrl}${routePath}` : 'unmatched',
      statusCode,
      durationMs: Math.round((performance.now() - startedAt) * 100) / 100,
      ...(typeof res.locals.errorCode === 'string' ? { errorCode: res.locals.errorCode } : {}),
    });
  });
  next();
});
app.use(helmet({ contentSecurityPolicy: { directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] } } }));
app.use((req, res, next) => {
  res.vary('Origin');
  const origin = req.get('origin');
  if (origin && origin !== env.webOrigin) {
    next(new HttpError(403, 'ORIGIN_NOT_ALLOWED', 'This origin is not allowed'));
    return;
  }
  if (origin) {
    res.setHeader('access-control-allow-origin', origin);
    res.setHeader('access-control-allow-credentials', 'true');
    res.setHeader('access-control-allow-headers', 'authorization, content-type, traceparent');
    res.setHeader('access-control-allow-methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    res.setHeader('access-control-expose-headers', 'content-disposition, x-request-id, x-trace-id');
    res.setHeader('access-control-max-age', '600');
  }
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  next();
});
app.use(express.json({ limit: '1mb', strict: true, type: 'application/json' }));

const rateLimit: RequestHandler = (req, res, next) => {
  const now = Date.now();
  const key = req.ip ?? req.socket.remoteAddress ?? 'unknown';
  const current = rateWindows.get(key);
  if (!current || now - current.startsAt >= 60_000) {
    if (!current && rateWindows.size >= 10_000) {
      for (const [address, window] of rateWindows) {
        if (now - window.startsAt >= 60_000) rateWindows.delete(address);
      }
      if (rateWindows.size >= 10_000) {
        res.setHeader('retry-after', '60');
        res.status(429).json({ success: false, error: { code: 'RATE_LIMITED', message: 'Too many distinct clients are active' } });
        return;
      }
    }
    rateWindows.set(key, { startsAt: now, count: 1 });
    next();
    return;
  }
  current.count += 1;
  if (current.count > 120) {
    res.setHeader('retry-after', String(Math.ceil((60_000 - (now - current.startsAt)) / 1000)));
    res.status(429).json({ success: false, error: { code: 'RATE_LIMITED', message: 'Too many requests' } });
    return;
  }
  next();
};

const careerStageSchema = z.enum(['student', 'recent_graduate', 'working_professional', 'career_switcher']);
const externalHttpUrl = z.httpUrl().max(2_048);
const profileSchema = z.object({
  fullName: z.string().trim().max(160).nullable().optional(),
  phone: z.string().trim().max(40).nullable().optional(),
  location: z.string().trim().max(160).nullable().optional(),
  headline: z.string().trim().max(180).nullable().optional(),
  biography: z.string().trim().max(5_000).nullable().optional(),
  portfolioUrl: externalHttpUrl.nullable().optional(),
  githubUrl: externalHttpUrl.nullable().optional(),
  linkedinUrl: externalHttpUrl.nullable().optional(),
  careerStage: careerStageSchema.nullable().optional(),
  experienceLevel: z.string().trim().max(80).nullable().optional(),
}).strict();
const educationSchema = z.object({
  institution: z.string().trim().min(1).max(200).optional(),
  degree: z.string().trim().max(120).nullable().optional(),
  fieldOfStudy: z.string().trim().max(160).nullable().optional(),
  location: z.string().trim().max(160).nullable().optional(),
  startDate: z.string().date().nullable().optional(),
  endDate: z.string().date().nullable().optional(),
  graduationYear: z.number().int().min(1900).max(2200).nullable().optional(),
  grade: z.string().trim().max(80).nullable().optional(),
  isCurrent: z.boolean().optional(),
  description: z.string().trim().max(2_000).nullable().optional(),
}).strict();
const preferencesSchema = z.object({
  preferredRoles: z.array(z.string().trim().min(1).max(120)).max(5).optional(),
  preferredCountries: z.array(z.string().trim().min(1).max(120)).max(30).optional(),
  preferredCities: z.array(z.string().trim().min(1).max(120)).max(30).optional(),
  preferredWorkModes: z.array(z.enum(['remote', 'hybrid', 'onsite'])).max(3).optional(),
  preferredEmployment: z.array(z.enum(['full_time', 'part_time', 'contract', 'internship', 'temporary'])).max(5).optional(),
  interestedSkills: z.array(z.string().trim().min(1).max(120)).max(100).optional(),
  searchRegion: z.string().trim().max(80).nullable().optional(),
}).strict();
const onboardingSchema = z.object({
  profile: profileSchema.optional(),
  education: educationSchema.optional(),
  preferences: preferencesSchema.optional(),
}).strict();
const educationRecordSchema = z.object({
  institution: z.string().trim().min(1).max(200).optional(),
  degree: z.string().trim().max(120).nullable().optional(),
  fieldOfStudy: z.string().trim().max(160).nullable().optional(),
  location: z.string().trim().max(160).nullable().optional(),
  startDate: z.string().date().nullable().optional(),
  endDate: z.string().date().nullable().optional(),
  graduationYear: z.number().int().min(1900).max(2200).nullable().optional(),
  grade: z.string().trim().max(80).nullable().optional(),
  isCurrent: z.boolean().optional(),
  description: z.string().trim().max(2_000).nullable().optional(),
}).strict();
const experienceRecordSchema = z.object({
  company: z.string().trim().min(1).max(200).optional(),
  title: z.string().trim().min(1).max(160).optional(),
  location: z.string().trim().max(160).nullable().optional(),
  employmentType: z.enum(['full_time', 'part_time', 'contract', 'internship', 'temporary']).nullable().optional(),
  startDate: z.string().date().nullable().optional(),
  endDate: z.string().date().nullable().optional(),
  isCurrent: z.boolean().optional(),
  description: z.string().trim().max(5_000).nullable().optional(),
}).strict();
const projectRecordSchema = z.object({
  name: z.string().trim().min(1).max(200).optional(),
  description: z.string().trim().max(5_000).nullable().optional(),
  role: z.string().trim().max(160).nullable().optional(),
  projectUrl: externalHttpUrl.nullable().optional(),
  repositoryUrl: externalHttpUrl.nullable().optional(),
  startDate: z.string().date().nullable().optional(),
  endDate: z.string().date().nullable().optional(),
  technologies: z.array(z.string().trim().min(1).max(120)).max(100).optional(),
}).strict();
const applicationStatuses = z.enum(['interested', 'saved', 'applied', 'assessment', 'interview', 'offer', 'rejected', 'withdrawn']);
const voiceTranscriptSchema = z.object({
  roomName: z.string().min(1).max(200),
  entries: z.array(z.object({
    speaker: z.enum(['interviewer', 'candidate']),
    content: z.string().trim().min(1).max(4_000),
  }).strict()).max(100),
}).strict();
const applicationCreateSchema = z.object({
  companyName: z.string().trim().min(1).max(200),
  jobTitle: z.string().trim().min(1).max(200),
  applicationUrl: externalHttpUrl.nullable().optional(),
  jobId: z.uuid().nullable().optional(),
  status: applicationStatuses.optional(),
  appliedAt: z.string().date().nullable().optional(),
  nextStepAt: z.string().date().nullable().optional(),
}).strict();
const applicationUpdateSchema = z.object({
  status: applicationStatuses.optional(),
  applicationUrl: externalHttpUrl.nullable().optional(),
  appliedAt: z.string().date().nullable().optional(),
  nextStepAt: z.string().date().nullable().optional(),
  eventNote: z.string().trim().max(1_000).nullable().optional(),
}).strict();
const applicationNoteSchema = z.object({ body: z.string().trim().min(1).max(5_000) }).strict();
const accountDeletionSchema = z.object({ confirmation: z.literal('DELETE') }).strict();
const roadmapGenerateSchema = z.object({
  targetRole: z.string().trim().min(1).max(160).optional(),
  consentAccepted: z.literal(true),
  includeInterviewFeedback: z.boolean().optional(),
}).strict();
const roadmapTaskUpdateSchema = z.object({
  status: z.enum(['not_started', 'in_progress', 'completed', 'skipped']),
}).strict();
const roadmapMilestoneUpdateSchema = z.object({
  title: z.string().trim().min(1).max(160).optional(),
  description: z.string().trim().max(800).nullable().optional(),
  dueDate: z.string().date().nullable().optional(),
}).strict();
const roadmapTaskEditSchema = z.object({
  title: z.string().trim().min(1).max(160).optional(),
  description: z.string().trim().max(800).nullable().optional(),
  estimatedHours: z.number().min(0.5).max(100).nullable().optional(),
  resourceUrl: externalHttpUrl.nullable().optional(),
}).strict();
const roadmapCustomTaskSchema = z.object({
  title: z.string().trim().min(1).max(160),
  description: z.string().trim().max(800).nullable().optional(),
  estimatedHours: z.number().min(0.5).max(100).nullable().optional(),
  resourceUrl: externalHttpUrl.nullable().optional(),
}).strict();
const interviewCreateSchema = z.object({
  targetRole: z.string().trim().min(1).max(160),
  type: z.enum(interviewTypes),
  difficulty: z.enum(interviewDifficulties),
  questionCount: z.number().int().min(3).max(12),
  timeLimit: z.number().int().min(5).max(90).nullable().optional(),
  focusAreas: z.array(z.string().trim().min(1).max(80)).max(10).default([]),
  consentAccepted: z.literal(true),
  voiceTranscriptConsent: z.boolean().default(false),
}).strict();
const interviewAnswerSchema = z.object({
  answerText: z.string().trim().min(1).max(10_000),
  durationSec: z.number().int().min(0).max(7_200).nullable().optional(),
}).strict();
const resumeUploadSchema = z.object({
  fileName: z.string().trim().min(1).max(180),
  mimeType: z.string().trim().min(1).max(160),
  fileSize: z.number().int().min(1).max(10 * 1024 * 1024),
}).strict();
const resumeCompleteSchema = z.object({ resumeId: z.uuid(), versionId: z.uuid() }).strict();
const resumeQualitySchema = z.object({
  consentAccepted: z.literal(true),
  targetRole: z.string().trim().min(1).max(160).optional(),
}).strict();
const resumeProfileExtractionSchema = z.object({ consentAccepted: z.literal(true) }).strict();
const resumeEntityConfirmationSchema = z.object({ value: z.string().trim().min(1).max(10_000) }).strict();
const candidateSkillsSchema = z.object({
  skills: z.array(z.object({
    skillId: z.uuid(),
    proficiency: z.enum(['beginner', 'intermediate', 'advanced', 'expert']).nullable().optional(),
    yearsExperience: z.number().min(0).max(80).nullable().optional(),
  }).strict()).max(200),
}).strict();
const skillAssessmentSchema = z.object({
  skillId: z.uuid(),
  score: z.number().min(0).max(100).nullable().optional(),
  proficiency: z.enum(['beginner', 'intermediate', 'advanced', 'expert']).nullable().optional(),
  evidence: z.string().trim().max(2_000).nullable().optional(),
}).strict();
const jobSearchSchema = z.object({
  q: z.string().trim().max(120).optional(),
  company: z.string().trim().max(160).optional(),
  location: z.string().trim().max(160).optional(),
  arrangement: z.enum(['remote', 'hybrid', 'onsite', 'unknown']).optional(),
  employmentType: z.enum(['full_time', 'part_time', 'contract', 'internship', 'temporary']).optional(),
  entryLevel: z.enum(['true', 'false']).transform((value) => value === 'true').optional(),
  salaryMin: z.coerce.number().finite().min(0).max(1_000_000_000).optional(),
  salaryMax: z.coerce.number().finite().min(0).max(1_000_000_000).optional(),
}).strict().refine((filters) => filters.salaryMin === undefined || filters.salaryMax === undefined || filters.salaryMin <= filters.salaryMax, {
  message: 'salaryMin must not exceed salaryMax', path: ['salaryMin'],
});

registerOpenApiRequestSchemas({
  ProfilePatch: profileSchema,
  Onboarding: onboardingSchema,
  Education: educationRecordSchema.extend({ institution: z.string().trim().min(1).max(200) }),
  EducationPatch: educationRecordSchema,
  Experience: experienceRecordSchema.extend({ company: z.string().trim().min(1).max(200), title: z.string().trim().min(1).max(160) }),
  ExperiencePatch: experienceRecordSchema,
  Project: projectRecordSchema.extend({ name: z.string().trim().min(1).max(200) }),
  ProjectPatch: projectRecordSchema,
  CandidateSkills: candidateSkillsSchema,
  SkillAssessment: skillAssessmentSchema,
  ApplicationCreate: applicationCreateSchema,
  ApplicationPatch: applicationUpdateSchema,
  ApplicationNote: applicationNoteSchema,
  RoadmapGenerate: roadmapGenerateSchema,
  RoadmapTaskPatch: roadmapTaskUpdateSchema,
  RoadmapMilestonePatch: roadmapMilestoneUpdateSchema,
  RoadmapTaskEdit: roadmapTaskEditSchema,
  RoadmapCustomTask: roadmapCustomTaskSchema,
  InterviewCreate: interviewCreateSchema,
  InterviewAnswer: interviewAnswerSchema,
  ResumeUpload: resumeUploadSchema,
  ResumeConfirm: resumeCompleteSchema,
  Consent: resumeProfileExtractionSchema,
  ResumeEntityConfirm: resumeEntityConfirmationSchema,
  ResumeQualityConsent: resumeQualitySchema,
  AccountDeletion: accountDeletionSchema,
});

function parseId(value: string | string[] | undefined): string {
  const result = z.uuid().safeParse(typeof value === 'string' ? value : undefined);
  if (!result.success) throw new HttpError(400, 'VALIDATION_ERROR', 'id must be a valid UUID');
  return result.data;
}

function parseBody<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) {
    throw new HttpError(400, 'VALIDATION_ERROR', result.error.issues.map((issue) => `${issue.path.join('.') || 'body'}: ${issue.message}`).join('; '));
  }
  return result.data;
}

function dateTime(value: string | Date | null | undefined): Date | null | undefined {
  return typeof value === 'string' ? new Date(`${value}T00:00:00.000Z`) : value;
}

function response<T>(res: express.Response, data: T, status = 200): void {
  res.status(status).json({ success: true, data });
}

app.get('/health', (_req, res) => response(res, { status: 'ok', service: 'skillsync-api' }));
app.get('/ready', async (_req, res) => {
  try {
    await prisma.user.count();
  } catch (error) {
    logEvent('error', 'api.readiness.database_failed', {
      traceId: res.locals.traceId,
      errorType: error instanceof Error ? error.name : 'UnknownError',
      ...(error && typeof error === 'object' && 'code' in error && typeof error.code === 'string' ? { errorCode: error.code } : {}),
    });
    res.status(503).json({ success: false, error: { code: 'SERVICE_NOT_READY', message: 'The database is not ready' } });
    return;
  }
  const redis = await checkRedisReadiness();
  const dependencies = { database: 'connected', redis };
  if (redis === 'unavailable') {
    res.status(503).json({ success: false, error: { code: 'SERVICE_NOT_READY', message: 'A required background queue is not ready' } });
    return;
  }
  response(res, { status: 'ready', dependencies });
});
app.get('/api/v1/health', (_req, res) => response(res, { status: 'ok', service: 'skillsync-api', version: 1 }));
app.get('/openapi.json', (_req, res) => {
  res.setHeader('cache-control', 'public, max-age=300');
  res.json(openApiDocument);
});

app.post('/internal/v1/interviews/:sessionId/transcript', rateLimit, async (req, res) => {
  const configuredSecret = env.interviewAgentCallbackSecret;
  const suppliedSecret = req.get('authorization')?.replace(/^Bearer\s+/i, '') ?? '';
  const expected = Buffer.from(configuredSecret ?? '');
  const supplied = Buffer.from(suppliedSecret);
  if (!configuredSecret || expected.length !== supplied.length || !timingSafeEqual(expected, supplied)) {
    throw new HttpError(401, 'INTERNAL_AUTH_INVALID', 'Invalid internal service credential');
  }
  const sessionId = parseId(req.params.sessionId);
  const body = parseBody(voiceTranscriptSchema, req.body);
  await saveVoiceTranscript(sessionId, body.roomName, body.entries);
  response(res, { saved: body.entries.length });
});

app.use('/api/v1', rateLimit, requireUser);
app.use('/api/v1', (_req, res, next) => {
  res.setHeader('cache-control', 'no-store');
  next();
});
app.use('/api/v1', async (req, res, next) => {
  try {
    res.locals.candidate = await syncAuthenticatedUser(req);
    next();
  } catch (error) {
    next(error);
  }
});

app.get('/api/v1/skills', async (req, res) => {
  const parsed = z.string().trim().max(120).safeParse(req.query.q ?? '');
  if (!parsed.success) throw new HttpError(400, 'VALIDATION_ERROR', 'q must be 120 characters or fewer');
  response(res, await searchSkills(parsed.data));
});

app.get('/api/v1/dashboard/overview', async (_req, res) => {
  response(res, await getDashboardOverview(res.locals.candidate.id));
});
app.get('/api/v1/notifications', async (req, res) => {
  const parsed = z.coerce.number().int().min(1).max(50).optional().safeParse(req.query.limit);
  if (!parsed.success) throw new HttpError(400, 'VALIDATION_ERROR', 'limit must be an integer between 1 and 50');
  response(res, await listNotifications(res.locals.candidate.id, parsed.data));
});
app.post('/api/v1/notifications/read-all', async (_req, res) => {
  response(res, await markAllNotificationsRead(res.locals.candidate.id));
});
app.post('/api/v1/notifications/:id/read', async (req, res) => {
  response(res, await markNotificationRead(res.locals.candidate.id, parseId(req.params.id)));
});
app.get('/api/v1/llm/config', (_req, res) => {
  const configured = (feature: Parameters<typeof getFeatureProviderTargets>[0]) => getFeatureProviderTargets(feature).map(({ provider, model }) => ({ provider, model }));
  response(res, {
    roadmap: configured('roadmap'),
    resumeQuality: configured('resume_quality'),
    resumeProfileExtraction: configured('resume_profile_extraction'),
    interviewQuestions: configured('interview_questions'),
    interviewEvaluation: configured('interview_evaluation'),
  });
});

app.get('/api/v1/skills/me', async (_req, res) => {
  response(res, await listCandidateSkills(res.locals.candidate.id));
});
app.put('/api/v1/skills/me', async (req, res) => {
  const body = parseBody(candidateSkillsSchema, req.body);
  response(res, await replaceDeclaredSkills(res.locals.candidate.id, body.skills));
});
app.get('/api/v1/skills/assessments', async (_req, res) => {
  response(res, await listSkillAssessments(res.locals.candidate.id));
});
app.post('/api/v1/skills/assessments', async (req, res) => {
  const fields = parseBody(skillAssessmentSchema, req.body);
  response(res, await createSkillAssessment(res.locals.candidate.id, fields), 201);
});
app.get('/api/v1/skills/gaps', async (req, res) => {
  const targetRole = z.string().trim().max(160).safeParse(req.query.targetRole ?? '');
  if (!targetRole.success) throw new HttpError(400, 'VALIDATION_ERROR', 'targetRole must be 160 characters or fewer');
  response(res, await getSkillGaps(res.locals.candidate.id, targetRole.data));
});

app.get('/api/v1/roadmaps', async (_req, res) => {
  response(res, await listRoadmaps(res.locals.candidate.id));
});
app.post('/api/v1/roadmaps/generate', async (req, res) => {
  const fields = parseBody(roadmapGenerateSchema, req.body);
  response(res, await generateRoadmap(res.locals.candidate.id, fields.targetRole, fields.consentAccepted, fields.includeInterviewFeedback), 201);
});
app.patch('/api/v1/roadmaps/:roadmapId/tasks/:taskId', async (req, res) => {
  const fields = parseBody(roadmapTaskUpdateSchema, req.body);
  response(res, await updateRoadmapTask(
    res.locals.candidate.id,
    parseId(req.params.roadmapId),
    parseId(req.params.taskId),
    fields.status,
  ));
});
app.patch('/api/v1/roadmaps/:roadmapId/tasks/:taskId/details', async (req, res) => {
  const fields = parseBody(roadmapTaskEditSchema, req.body);
  response(res, await editRoadmapTask(
    res.locals.candidate.id,
    parseId(req.params.roadmapId),
    parseId(req.params.taskId),
    fields,
  ));
});
app.patch('/api/v1/roadmaps/:roadmapId/milestones/:milestoneId', async (req, res) => {
  const fields = parseBody(roadmapMilestoneUpdateSchema, req.body);
  response(res, await updateRoadmapMilestone(
    res.locals.candidate.id,
    parseId(req.params.roadmapId),
    parseId(req.params.milestoneId),
    fields,
  ));
});
app.post('/api/v1/roadmaps/:roadmapId/milestones/:milestoneId/tasks', async (req, res) => {
  const fields = parseBody(roadmapCustomTaskSchema, req.body);
  response(res, await addRoadmapTask(
    res.locals.candidate.id,
    parseId(req.params.roadmapId),
    parseId(req.params.milestoneId),
    fields,
  ), 201);
});

app.get('/api/v1/interviews', async (_req, res) => {
  response(res, await listInterviews(res.locals.candidate.id));
});
app.post('/api/v1/interviews', async (req, res) => {
  const fields = parseBody(interviewCreateSchema, req.body);
  if (fields.voiceTranscriptConsent && !env.interviewAgentCallbackSecret) {
    throw new HttpError(503, 'VOICE_TRANSCRIPT_SYNC_NOT_CONFIGURED', 'Voice transcript storage is not configured');
  }
  response(res, await createInterview(res.locals.candidate.id, fields), 201);
});
app.get('/api/v1/interviews/:sessionId', async (req, res) => {
  response(res, await getInterview(res.locals.candidate.id, parseId(req.params.sessionId)));
});
app.post('/api/v1/interviews/:sessionId/start', async (req, res) => {
  response(res, await beginInterview(res.locals.candidate.id, parseId(req.params.sessionId)));
});
app.post('/api/v1/interviews/:sessionId/voice', async (req, res) => {
  response(res, await createInterviewVoiceConnection(res.locals.candidate.id, parseId(req.params.sessionId)));
});
app.post('/api/v1/interviews/:sessionId/questions/:questionId/answer', async (req, res) => {
  const fields = parseBody(interviewAnswerSchema, req.body);
  response(res, await submitInterviewAnswer(
    res.locals.candidate.id,
    parseId(req.params.sessionId),
    parseId(req.params.questionId),
    fields.answerText,
    fields.durationSec ?? null,
  ), 201);
});
app.post('/api/v1/interviews/:sessionId/complete', async (req, res) => {
  response(res, await completeInterview(res.locals.candidate.id, parseId(req.params.sessionId)));
});
app.post('/api/v1/interviews/:sessionId/abandon', async (req, res) => {
  response(res, await abandonInterview(res.locals.candidate.id, parseId(req.params.sessionId)));
});
app.delete('/api/v1/interviews/:sessionId', async (req, res) => {
  response(res, await deleteInterview(res.locals.candidate.id, parseId(req.params.sessionId)));
});

app.get('/api/v1/resumes', async (_req, res) => {
  response(res, await listResumes(res.locals.candidate.id));
});
app.post('/api/v1/resumes/upload-url', async (req, res) => {
  const fields = parseBody(resumeUploadSchema, req.body);
  response(res, await createResumeUpload(res.locals.candidate.id, fields), 201);
});
app.post('/api/v1/resumes/confirm-upload', async (req, res) => {
  const fields = parseBody(resumeCompleteSchema, req.body);
  response(res, await completeResumeUpload(res.locals.candidate.id, parseId(fields.resumeId), parseId(fields.versionId)));
});
app.post('/api/v1/resumes/:resumeId/analyze', async (req, res) => {
  response(res, await analyzeResume(res.locals.candidate.id, parseId(req.params.resumeId)), 202);
});
app.get('/api/v1/resumes/:resumeId/processing-status', async (req, res) => {
  response(res, await getResumeProcessingStatus(res.locals.candidate.id, parseId(req.params.resumeId)));
});
app.get('/api/v1/resumes/:resumeId/analysis', async (req, res) => {
  response(res, await getResumeAnalysis(res.locals.candidate.id, parseId(req.params.resumeId)));
});
app.post('/api/v1/resumes/:resumeId/profile-extraction', async (req, res) => {
  const fields = parseBody(resumeProfileExtractionSchema, req.body);
  response(res, await generateResumeProfileExtraction(res.locals.candidate.id, parseId(req.params.resumeId), fields.consentAccepted));
});
app.post('/api/v1/resumes/:resumeId/entities/:entityId/confirm', async (req, res) => {
  const fields = parseBody(resumeEntityConfirmationSchema, req.body);
  response(res, await confirmResumeEntity(res.locals.candidate.id, parseId(req.params.resumeId), parseId(req.params.entityId), fields.value));
});
app.delete('/api/v1/resumes/:resumeId/entities/:entityId', async (req, res) => {
  response(res, await dismissResumeEntity(res.locals.candidate.id, parseId(req.params.resumeId), parseId(req.params.entityId)));
});
app.delete('/api/v1/resumes/:resumeId/profile-extraction', async (req, res) => {
  response(res, await withdrawResumeProfileExtraction(res.locals.candidate.id, parseId(req.params.resumeId)));
});
app.post('/api/v1/resumes/:resumeId/quality-analysis', async (req, res) => {
  const fields = parseBody(resumeQualitySchema, req.body);
  response(res, await generateResumeQualityAnalysis(
    res.locals.candidate.id,
    parseId(req.params.resumeId),
    fields.consentAccepted,
    fields.targetRole,
  ), 201);
});
app.delete('/api/v1/resumes/:resumeId/quality-analysis', async (req, res) => {
  response(res, await withdrawResumeQualityAnalysis(res.locals.candidate.id, parseId(req.params.resumeId)));
});
app.get('/api/v1/resumes/:resumeId/download', async (req, res) => {
  response(res, await getResumeDownload(res.locals.candidate.id, parseId(req.params.resumeId)));
});
app.delete('/api/v1/resumes/:resumeId', async (req, res) => {
  await deleteResume(res.locals.candidate.id, parseId(req.params.resumeId));
  res.status(204).end();
});

app.get('/api/v1/auth/me', async (_req, res) => {
  const user = res.locals.candidate;
  response(res, { user, ...(await getProfile(user.id)) });
});
app.get(['/api/v1/users/me', '/api/v1/profile'], async (_req, res) => {
  const user = res.locals.candidate;
  response(res, await getProfile(user.id));
});
app.patch(['/api/v1/users/me', '/api/v1/profile'], async (req, res) => {
  const body = parseBody(profileSchema, req.body);
  const user = res.locals.candidate;
  response(res, await updateProfile(user.id, body));
});
app.get('/api/v1/profile/completion', async (_req, res) => {
  const user = res.locals.candidate;
  const { profile } = await getProfile(user.id);
  response(res, getProfileCompletion(profile));
});
app.get('/api/v1/onboarding', async (_req, res) => {
  const user = res.locals.candidate;
  const data = await getProfile(user.id);
  response(res, { ...data, completed: data.profile?.onboardingCompleted ?? false });
});
app.put('/api/v1/onboarding', async (req, res) => {
  const body = parseBody(onboardingSchema, req.body);
  const user = res.locals.candidate;
  response(res, await saveOnboarding(user.id, body, false));
});
app.post('/api/v1/onboarding/complete', async (req, res) => {
  const body = parseBody(onboardingSchema, req.body);
  const user = res.locals.candidate;
  response(res, await saveOnboarding(user.id, body, true));
});

app.get('/api/v1/education', async (_req, res) => {
  const user = res.locals.candidate;
  response(res, await listEducation(user.id));
});
app.post('/api/v1/education', async (req, res) => {
  const parsed = parseBody(educationRecordSchema.extend({ institution: z.string().trim().min(1).max(200) }), req.body);
  const user = res.locals.candidate;
  response(res, await createEducation(user.id, parsed), 201);
});
app.patch('/api/v1/education/:id', async (req, res) => {
  const fields = parseBody(educationRecordSchema, req.body);
  const user = res.locals.candidate;
  response(res, await updateEducation(user.id, parseId(req.params.id), fields));
});
app.delete('/api/v1/education/:id', async (req, res) => {
  const user = res.locals.candidate;
  await deleteEducation(user.id, parseId(req.params.id));
  res.status(204).end();
});

app.get('/api/v1/experience', async (_req, res) => {
  const user = res.locals.candidate;
  response(res, await listExperience(user.id));
});
app.post('/api/v1/experience', async (req, res) => {
  const parsed = parseBody(experienceRecordSchema.extend({
    company: z.string().trim().min(1).max(200), title: z.string().trim().min(1).max(160),
  }), req.body);
  const user = res.locals.candidate;
  response(res, await createExperience(user.id, parsed), 201);
});
app.patch('/api/v1/experience/:id', async (req, res) => {
  const fields = parseBody(experienceRecordSchema, req.body);
  const user = res.locals.candidate;
  response(res, await updateExperience(user.id, parseId(req.params.id), fields));
});
app.delete('/api/v1/experience/:id', async (req, res) => {
  const user = res.locals.candidate;
  await deleteExperience(user.id, parseId(req.params.id));
  res.status(204).end();
});

app.get('/api/v1/projects', async (_req, res) => {
  const user = res.locals.candidate;
  response(res, await listProjects(user.id));
});
app.post('/api/v1/projects', async (req, res) => {
  const parsed = parseBody(projectRecordSchema.extend({ name: z.string().trim().min(1).max(200) }), req.body);
  const user = res.locals.candidate;
  response(res, await createProject(user.id, parsed), 201);
});
app.patch('/api/v1/projects/:id', async (req, res) => {
  const fields = parseBody(projectRecordSchema, req.body);
  const user = res.locals.candidate;
  response(res, await updateProject(user.id, parseId(req.params.id), fields));
});
app.delete('/api/v1/projects/:id', async (req, res) => {
  const user = res.locals.candidate;
  await deleteProject(user.id, parseId(req.params.id));
  res.status(204).end();
});

app.get('/api/v1/jobs', async (req, res) => {
  const parsed = jobSearchSchema.safeParse(req.query);
  if (!parsed.success) throw new HttpError(400, 'VALIDATION_ERROR', parsed.error.issues.map((issue) => `${issue.path.join('.') || 'query'}: ${issue.message}`).join('; '));
  response(res, await listActiveJobs({
    query: parsed.data.q,
    company: parsed.data.company,
    location: parsed.data.location,
    arrangement: parsed.data.arrangement,
    employmentType: parsed.data.employmentType,
    entryLevel: parsed.data.entryLevel,
    salaryMin: parsed.data.salaryMin,
    salaryMax: parsed.data.salaryMax,
  }));
});
app.get('/api/v1/jobs/:id', async (req, res) => {
  response(res, await getActiveJob(parseId(req.params.id)));
});
app.get('/api/v1/jobs/:id/match', async (req, res) => {
  response(res, await getCandidateJobMatch(res.locals.candidate.id, parseId(req.params.id)));
});
app.get('/api/v1/companies/recommended', async (_req, res) => {
  response(res, await recommendCompanies(res.locals.candidate.id));
});
app.get('/api/v1/saved-jobs', async (_req, res) => {
  response(res, await listSavedJobs(res.locals.candidate.id));
});
app.post('/api/v1/jobs/:id/save', async (req, res) => {
  response(res, await saveJob(res.locals.candidate.id, parseId(req.params.id)), 201);
});
app.delete('/api/v1/jobs/:id/save', async (req, res) => {
  await unsaveJob(res.locals.candidate.id, parseId(req.params.id));
  res.status(204).end();
});
app.get('/api/v1/applications', async (_req, res) => {
  response(res, await listApplications(res.locals.candidate.id));
});
app.post('/api/v1/applications', async (req, res) => {
  const fields = parseBody(applicationCreateSchema, req.body);
  response(res, await createApplication(res.locals.candidate.id, {
    ...fields,
    appliedAt: dateTime(fields.appliedAt),
    nextStepAt: dateTime(fields.nextStepAt),
  }), 201);
});
app.patch('/api/v1/applications/:id', async (req, res) => {
  const fields = parseBody(applicationUpdateSchema, req.body);
  response(res, await updateApplication(res.locals.candidate.id, parseId(req.params.id), {
    ...fields,
    appliedAt: dateTime(fields.appliedAt),
    nextStepAt: dateTime(fields.nextStepAt),
  }));
});
app.post('/api/v1/applications/:id/notes', async (req, res) => {
  const fields = parseBody(applicationNoteSchema, req.body);
  response(res, await addApplicationNote(res.locals.candidate.id, parseId(req.params.id), fields.body), 201);
});
app.delete('/api/v1/applications/:id/notes/:noteId', async (req, res) => {
  await deleteApplicationNote(res.locals.candidate.id, parseId(req.params.id), parseId(req.params.noteId));
  res.status(204).end();
});
app.delete('/api/v1/applications/:id', async (req, res) => {
  await deleteApplication(res.locals.candidate.id, parseId(req.params.id));
  res.status(204).end();
});

app.get('/api/v1/privacy/export', async (_req, res) => {
  const data = await exportUserData(res.locals.candidate.id);
  const date = new Date().toISOString().slice(0, 10);
  res.setHeader('content-disposition', `attachment; filename="skillsync-data-${date}.json"`);
  res.type('application/json').send(JSON.stringify(data, (_key, value: unknown) => typeof value === 'bigint' ? value.toString() : value));
});
app.delete('/api/v1/privacy/account', async (req, res) => {
  parseBody(accountDeletionSchema, req.body);
  const clerkUserId = res.locals.candidate.clerkUserId as string;
  await deleteUserAccount(res.locals.candidate.id);
  forgetAuthenticatedUser(clerkUserId);
  res.status(204).end();
});

app.use((_req, res) => {
  res.status(404).json({ success: false, error: { code: 'ROUTE_NOT_FOUND', message: 'The requested route was not found' } });
});

const errorHandler: ErrorRequestHandler = (error: unknown, _req, res, _next) => {
  const requestId = res.locals.requestId;
  const traceId = res.locals.traceId;
  if (error instanceof HttpError) {
    res.locals.errorCode = error.code;
    res.status(error.status).json({ success: false, error: { code: error.code, message: error.message } });
    return;
  }
  if (error && typeof error === 'object' && 'type' in error && error.type === 'entity.too.large') {
    res.locals.errorCode = 'PAYLOAD_TOO_LARGE';
    res.status(413).json({ success: false, error: { code: 'PAYLOAD_TOO_LARGE', message: 'Request body is too large' } });
    return;
  }
  if (error instanceof SyntaxError && 'body' in error) {
    res.locals.errorCode = 'INVALID_JSON';
    res.status(400).json({ success: false, error: { code: 'INVALID_JSON', message: 'Request body must be valid JSON' } });
    return;
  }
  res.locals.errorCode = 'INTERNAL_SERVER_ERROR';
  logEvent('error', 'api.request.failed', { requestId, traceId, errorType: error instanceof Error ? error.name : 'UnknownError' });
  Sentry.withScope((scope) => {
    scope.setTag('request_id', requestId);
    scope.setTag('trace_id', traceId);
    Sentry.captureException(error);
  });
  res.status(500).json({ success: false, error: { code: 'INTERNAL_SERVER_ERROR', message: 'An unexpected error occurred' } });
};
app.use(errorHandler);

export { app };

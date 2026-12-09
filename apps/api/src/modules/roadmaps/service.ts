import { randomUUID } from 'node:crypto';
import { db } from '../../prisma/db.js';
import { HttpError } from '../../lib/http.js';
import { generateRoadmap as generateRoadmapPlan } from '../../integrations/llm/roadmap.js';
import { getConfiguredFeatureModel, getFeatureProviderTargets } from '../../integrations/llm/gateway/provider-registry.js';
import { roleTitleMatches } from '../skills/role-matching.js';

const taskStatuses = ['not_started', 'in_progress', 'completed', 'skipped'] as const;
type TaskStatus = typeof taskStatuses[number];

async function requireOwnedRoadmap(userId: string, roadmapId: string) {
  const roadmap = await db.orm.public.Roadmap.where({ id: roadmapId, userId }).first();
  if (!roadmap) throw new HttpError(404, 'RESOURCE_NOT_FOUND', 'Roadmap not found');
  return roadmap;
}

async function requireOwnedMilestone(userId: string, roadmapId: string, milestoneId: string) {
  await requireOwnedRoadmap(userId, roadmapId);
  const milestone = await db.orm.public.RoadmapMilestone.where({ id: milestoneId, roadmapId }).first();
  if (!milestone) throw new HttpError(404, 'RESOURCE_NOT_FOUND', 'Roadmap milestone not found');
  return milestone;
}

async function requireOwnedTask(userId: string, roadmapId: string, taskId: string) {
  await requireOwnedRoadmap(userId, roadmapId);
  const task = await db.orm.public.RoadmapTask.where({ id: taskId }).first();
  if (!task) throw new HttpError(404, 'RESOURCE_NOT_FOUND', 'Roadmap task not found');
  const milestone = await db.orm.public.RoadmapMilestone.where({ id: task.milestoneId, roadmapId }).first();
  if (!milestone) throw new HttpError(404, 'RESOURCE_NOT_FOUND', 'Roadmap task not found');
  return task;
}

export async function listRoadmaps(userId: string) {
  const roads = await db.orm.public.Roadmap.where({ userId }).all();
  roads.sort((a, b) => b.version - a.version);

  return Promise.all(roads.map(async (roadmap) => {
    const milestones = await db.orm.public.RoadmapMilestone.where({ roadmapId: roadmap.id }).all();
    const recommendations = await db.orm.public.RoadmapRecommendation.where({ roadmapId: roadmap.id }).all();
    milestones.sort((a, b) => a.sortOrder - b.sortOrder);
    const withTasks = await Promise.all(milestones.map(async (milestone) => {
      const tasks = await db.orm.public.RoadmapTask.where({ milestoneId: milestone.id }).all();
      tasks.sort((a, b) => a.sortOrder - b.sortOrder);
      return {
        ...milestone,
        tasks: await Promise.all(tasks.map(async (task) => ({
          ...task,
          progress: await db.orm.public.TaskProgress.where({ taskId: task.id }).first(),
        }))),
      };
    }));
    const withRecommendations = await Promise.all(recommendations.map(async (recommendation) => {
      const job = recommendation.jobId ? await db.orm.public.Job.where({ id: recommendation.jobId }).first() : null;
      const company = job?.companyId ? await db.orm.public.Company.where({ id: job.companyId }).first() : null;
      const now = Date.now();
      const available = Boolean(job && job.status === 'active' && job.lastVerifiedAt
        && now - job.lastVerifiedAt.getTime() <= 7 * 24 * 60 * 60 * 1_000
        && (!job.expiresAt || job.expiresAt.getTime() > now));
      return {
        ...recommendation,
        available,
        job: job ? { id: job.id, title: job.title, companyName: company?.name ?? null, applicationUrl: job.applicationUrl } : null,
      };
    }));
    return { ...roadmap, milestones: withTasks, recommendations: withRecommendations };
  }));
}

async function getInterviewPracticeContext(userId: string, targetRole: string) {
  const sessions = await db.orm.public.InterviewSession.where({ userId, status: 'completed' }).all();
  sessions.sort((left, right) => right.createdAt.getTime() - left.createdAt.getTime());
  const session = sessions.find((item) => roleTitleMatches(targetRole, item.targetRole)) ?? sessions[0];
  if (!session) return null;
  const evaluations = await db.orm.public.InterviewEvaluation.where({ sessionId: session.id }).all();
  const dimensions = evaluations
    .filter((item) => item.score !== null)
    .sort((left, right) => (left.score ?? 0) - (right.score ?? 0))
    .slice(0, 3)
    .map((item) => ({ dimension: item.dimension, score: item.score ?? 0 }));
  return dimensions.length ? { sessionId: session.id, targetRole: session.targetRole, dimensions } : null;
}

export async function generateRoadmap(userId: string, requestedTargetRole?: string, consentAccepted = false, includeInterviewFeedback = false) {
  if (consentAccepted !== true) throw new HttpError(400, 'CONSENT_REQUIRED', 'Consent is required before sending career context to an AI provider');
  const [profile, preference, userSkills] = await Promise.all([
    db.orm.public.UserProfile.where({ userId }).first(),
    db.orm.public.UserPreference.where({ userId }).first(),
    db.orm.public.UserSkill.where({ userId }).all(),
  ]);
  const targetRole = requestedTargetRole?.trim() || preference?.preferredRoles[0]?.trim();
  if (!targetRole) {
    throw new HttpError(400, 'TARGET_ROLE_REQUIRED', 'Add a target role in your career preferences or enter one to generate a roadmap');
  }

  const interviewFeedback = includeInterviewFeedback ? await getInterviewPracticeContext(userId, targetRole) : null;

  const interests = [...(preference?.interestedSkills ?? [])].slice(0, 40);
  const currentSkills = (await Promise.all(userSkills.slice(0, 40).map(async (userSkill) =>
    (await db.orm.public.Skill.select('name').where({ id: userSkill.skillId }).first())?.name ?? null,
  ))).filter((name): name is string => Boolean(name));
  const providers = [...new Set(getFeatureProviderTargets('roadmap').map((target) => target.provider))].join(',') || 'unconfigured';
  await db.orm.public.UserConsent.create({
    id: randomUUID(), userId, purpose: 'career_roadmap_ai', granted: true,
    policyVersion: `career-roadmap-v1:${providers}`,
  });
  if (includeInterviewFeedback) {
    await db.orm.public.UserConsent.create({
      id: randomUUID(), userId, purpose: 'career_roadmap_interview_feedback', granted: true,
      policyVersion: 'career-roadmap-interview-feedback-v1',
    });
  }
  const now = Date.now();
  const matchingJobs = (await db.orm.public.Job.where({ status: 'active' }).all())
    .filter((job) => roleTitleMatches(targetRole, job.title)
      && job.lastVerifiedAt !== null && job.lastVerifiedAt.getTime() >= now - 7 * 24 * 60 * 60 * 1_000
      && (!job.expiresAt || job.expiresAt.getTime() > now))
    .sort((left, right) => (right.lastVerifiedAt?.getTime() ?? 0) - (left.lastVerifiedAt?.getTime() ?? 0))
    .slice(0, 5);
  let generated: Awaited<ReturnType<typeof generateRoadmapPlan>>;
  try {
    generated = await generateRoadmapPlan({
      targetRole,
      experienceLevel: profile?.experienceLevel ?? null,
      careerStage: profile?.careerStage ?? null,
      interests,
      currentSkills,
    });
  } catch (error) {
    const errorCode = error instanceof HttpError ? error.code : 'AI_PROVIDER_UNAVAILABLE';
    const configured = getConfiguredFeatureModel('roadmap');
    await db.orm.public.LLMRequest.create({
      id: randomUUID(),
      feature: 'career_roadmap',
      provider: configured.provider,
      model: configured.model,
      status: 'failed',
      promptVersion: 'career-roadmap-v1',
      errorCode,
      metadata: { userId, targetRole },
    }).catch(() => undefined);
    throw error;
  }

  const requestId = randomUUID();
  const roadmap = await db.transaction(async (tx) => {
    const existing = await tx.orm.public.Roadmap.select('version').where({ userId }).all();
    const version = existing.reduce((highest, row) => Math.max(highest, row.version), 0) + 1;
    await tx.orm.public.Roadmap.where({ userId, status: 'active' }).updateMany({ status: 'archived' });
    const created = await tx.orm.public.Roadmap.create({
      id: randomUUID(),
      userId,
      title: generated.plan.title,
      targetRole,
      version,
      status: 'active',
      algorithmVersion: 'career-roadmap-v1',
      sourceSnapshot: {
        targetRole,
        careerStage: profile?.careerStage ?? null,
        experienceLevel: profile?.experienceLevel ?? null,
        interests,
        currentSkills,
        matchedVerifiedJobCount: matchingJobs.length,
        interviewFeedbackSessionId: interviewFeedback?.sessionId ?? null,
        interviewFeedbackDimensions: interviewFeedback?.dimensions ?? [],
        provider: generated.provider,
        model: generated.model,
      },
    });

    for (const [milestoneIndex, sourceMilestone] of generated.plan.milestones.entries()) {
      const milestone = await tx.orm.public.RoadmapMilestone.create({
        id: randomUUID(),
        roadmapId: created.id,
        title: sourceMilestone.title,
        description: sourceMilestone.description,
        sortOrder: milestoneIndex,
      });
      for (const [taskIndex, sourceTask] of sourceMilestone.tasks.entries()) {
        const task = await tx.orm.public.RoadmapTask.create({
          id: randomUUID(),
          milestoneId: milestone.id,
          title: sourceTask.title,
          description: sourceTask.description,
          estimatedHours: sourceTask.estimatedHours,
          sortOrder: taskIndex,
        });
        await tx.orm.public.TaskProgress.create({
          id: randomUUID(),
          taskId: task.id,
          status: 'not_started',
        });
      }
    }

    if (interviewFeedback) {
      const milestone = await tx.orm.public.RoadmapMilestone.create({
        id: randomUUID(), roadmapId: created.id, title: 'Interview practice focus',
        description: `Practice areas from your completed ${interviewFeedback.targetRole} interview report. Your answers and scores were not sent to the roadmap AI provider.`,
        sortOrder: generated.plan.milestones.length,
      });
      for (const [taskIndex, item] of interviewFeedback.dimensions.entries()) {
        const task = await tx.orm.public.RoadmapTask.create({
          id: randomUUID(), milestoneId: milestone.id, title: `Practice ${item.dimension}`,
          description: `Your latest completed interview report scored this area ${item.score}/100. Review the report, then practice another response for ${targetRole}.`,
          estimatedHours: 1, sortOrder: taskIndex,
        });
        await tx.orm.public.TaskProgress.create({ id: randomUUID(), taskId: task.id, status: 'not_started' });
      }
    }

    await tx.orm.public.LLMRequest.create({
      id: requestId,
      feature: 'career_roadmap',
      provider: generated.provider,
      model: generated.model,
      status: 'completed',
      promptVersion: 'career-roadmap-v1',
      inputTokens: generated.inputTokens,
      outputTokens: generated.outputTokens,
      latencyMs: generated.latencyMs,
      metadata: { userId, targetRole, roadmapId: created.id },
    });
    await tx.orm.public.AIUsageRecord.create({
      id: randomUUID(),
      requestId,
      provider: generated.provider,
      model: generated.model,
      inputTokens: generated.inputTokens ?? 0,
      outputTokens: generated.outputTokens ?? 0,
      costMicros: generated.costMicros,
    });
    await tx.orm.public.Notification.create({
      id: randomUUID(), userId, type: 'roadmap_ready',
      title: 'Your career roadmap is ready', body: `Your preparation plan for ${targetRole} is ready to review.`,
      metadata: { roadmapId: created.id, targetRole },
    });
    for (const job of matchingJobs) {
      await tx.orm.public.RoadmapRecommendation.create({
        id: randomUUID(), roadmapId: created.id, jobId: job.id,
        reason: `This verified listing matched the target role when roadmap version ${version} was created.`,
        metadata: { algorithmVersion: 'roadmap-job-match-v1', verifiedAt: job.lastVerifiedAt?.toISOString() ?? null },
      });
    }

    return created;
  });

  const [created] = await listRoadmaps(userId).then((items) => items.filter((item) => item.id === roadmap.id));
  if (!created) throw new Error('Generated roadmap was not available after saving');
  return created;
}

export async function updateRoadmapTask(userId: string, roadmapId: string, taskId: string, status: TaskStatus) {
  if (!taskStatuses.includes(status)) throw new HttpError(400, 'VALIDATION_ERROR', 'Unsupported task status');
  const task = await requireOwnedTask(userId, roadmapId, taskId);

  const current = await db.orm.public.TaskProgress.where({ taskId }).first();
  const completedAt = status === 'completed' ? current?.completedAt ?? new Date() : null;
  if (current) {
    return db.orm.public.TaskProgress.where({ taskId }).update({ status, completedAt });
  }
  return db.orm.public.TaskProgress.create({ id: randomUUID(), taskId, status, completedAt });
}

export async function editRoadmapTask(userId: string, roadmapId: string, taskId: string, fields: {
  title?: string;
  description?: string | null;
  estimatedHours?: number | null;
  resourceUrl?: string | null;
}) {
  const task = await requireOwnedTask(userId, roadmapId, taskId);
  if (Object.keys(fields).length === 0) return task;
  const updated = await db.orm.public.RoadmapTask.where({ id: task.id }).update(fields);
  if (!updated) throw new HttpError(409, 'ROADMAP_TASK_CHANGED', 'The roadmap task changed before it could be saved');
  return updated;
}

export async function updateRoadmapMilestone(userId: string, roadmapId: string, milestoneId: string, fields: {
  title?: string;
  description?: string | null;
  dueDate?: string | null;
}) {
  const milestone = await requireOwnedMilestone(userId, roadmapId, milestoneId);
  if (Object.keys(fields).length === 0) return milestone;
  const updates = {
    ...fields,
    ...(fields.dueDate === undefined ? {} : { dueDate: fields.dueDate === null ? null : new Date(`${fields.dueDate}T00:00:00.000Z`) }),
  };
  const updated = await db.orm.public.RoadmapMilestone.where({ id: milestone.id, roadmapId }).update(updates);
  if (!updated) throw new HttpError(409, 'ROADMAP_MILESTONE_CHANGED', 'The roadmap milestone changed before it could be saved');
  return updated;
}

export async function addRoadmapTask(userId: string, roadmapId: string, milestoneId: string, fields: {
  title: string;
  description?: string | null;
  estimatedHours?: number | null;
  resourceUrl?: string | null;
}) {
  await requireOwnedMilestone(userId, roadmapId, milestoneId);
  return db.transaction(async (tx) => {
    const current = await tx.orm.public.RoadmapTask.where({ milestoneId }).all();
    const task = await tx.orm.public.RoadmapTask.create({
      id: randomUUID(), milestoneId, title: fields.title, description: fields.description ?? null,
      estimatedHours: fields.estimatedHours ?? null, resourceUrl: fields.resourceUrl ?? null,
      sortOrder: current.reduce((max, item) => Math.max(max, item.sortOrder), -1) + 1,
    });
    const progress = await tx.orm.public.TaskProgress.create({ id: randomUUID(), taskId: task.id, status: 'not_started' });
    return { ...task, progress };
  });
}

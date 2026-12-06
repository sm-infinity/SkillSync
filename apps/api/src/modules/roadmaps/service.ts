import { randomUUID } from 'node:crypto';
import { db } from '../../prisma/db.js';
import { HttpError } from '../../lib/http.js';
import { generateRoadmap as generateRoadmapPlan } from '../../integrations/llm/roadmap.js';
import { getConfiguredFeatureModel } from '../../integrations/llm/gateway/provider-registry.js';

const taskStatuses = ['not_started', 'in_progress', 'completed', 'skipped'] as const;
type TaskStatus = typeof taskStatuses[number];

export async function listRoadmaps(userId: string) {
  const roads = await db.orm.public.Roadmap.where({ userId }).all();
  roads.sort((a, b) => b.version - a.version);

  return Promise.all(roads.map(async (roadmap) => {
    const milestones = await db.orm.public.RoadmapMilestone.where({ roadmapId: roadmap.id }).all();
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
    return { ...roadmap, milestones: withTasks };
  }));
}

export async function generateRoadmap(userId: string, requestedTargetRole?: string) {
  const [profile, preference, userSkills] = await Promise.all([
    db.orm.public.UserProfile.where({ userId }).first(),
    db.orm.public.UserPreference.where({ userId }).first(),
    db.orm.public.UserSkill.where({ userId }).all(),
  ]);
  const targetRole = requestedTargetRole?.trim() || preference?.preferredRoles[0]?.trim();
  if (!targetRole) {
    throw new HttpError(400, 'TARGET_ROLE_REQUIRED', 'Add a target role in your career preferences or enter one to generate a roadmap');
  }

  const interests = [...(preference?.interestedSkills ?? [])].slice(0, 40);
  const currentSkills = (await Promise.all(userSkills.slice(0, 40).map(async (userSkill) =>
    (await db.orm.public.Skill.select('name').where({ id: userSkill.skillId }).first())?.name ?? null,
  ))).filter((name): name is string => Boolean(name));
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
    const created = await tx.orm.public.Roadmap.create({
      id: randomUUID(),
      userId,
      title: generated.plan.title,
      targetRole,
      version,
      status: 'active',
      algorithmVersion: 'gemini-roadmap-v1',
      sourceSnapshot: {
        targetRole,
        careerStage: profile?.careerStage ?? null,
        experienceLevel: profile?.experienceLevel ?? null,
        interests,
        currentSkills,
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

    return created;
  });

  const [created] = await listRoadmaps(userId).then((items) => items.filter((item) => item.id === roadmap.id));
  if (!created) throw new Error('Generated roadmap was not available after saving');
  return created;
}

export async function updateRoadmapTask(userId: string, roadmapId: string, taskId: string, status: TaskStatus) {
  if (!taskStatuses.includes(status)) throw new HttpError(400, 'VALIDATION_ERROR', 'Unsupported task status');
  const roadmap = await db.orm.public.Roadmap.where({ id: roadmapId, userId }).first();
  if (!roadmap) throw new HttpError(404, 'RESOURCE_NOT_FOUND', 'Roadmap not found');
  const milestones = await db.orm.public.RoadmapMilestone.where({ roadmapId }).all();
  const candidates = await Promise.all(milestones.map((milestone) =>
    db.orm.public.RoadmapTask.where({ id: taskId, milestoneId: milestone.id }).first(),
  ));
  const task = candidates.find((candidate) => candidate !== null);
  if (!task) throw new HttpError(404, 'RESOURCE_NOT_FOUND', 'Roadmap task not found');

  const current = await db.orm.public.TaskProgress.where({ taskId }).first();
  const completedAt = status === 'completed' ? current?.completedAt ?? new Date() : null;
  if (current) {
    return db.orm.public.TaskProgress.where({ taskId }).update({ status, completedAt });
  }
  return db.orm.public.TaskProgress.create({ id: randomUUID(), taskId, status, completedAt });
}

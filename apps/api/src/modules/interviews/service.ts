import { randomUUID } from 'node:crypto';
import { HttpError } from '../../lib/http.js';
import { evaluateInterview, generateInterviewQuestions } from '../../integrations/llm/interviews.js';
import { getConfiguredFeatureModel, getFeatureProviderTargets } from '../../integrations/llm/gateway/provider-registry.js';
import { db } from '../../prisma/db.js';

const types = ['behavioral', 'technical', 'system_design', 'mixed'] as const;
const difficulties = ['beginner', 'intermediate', 'advanced'] as const;
const statuses = ['ready', 'in_progress', 'completed', 'abandoned', 'failed'] as const;
const rubricVersion = 'mock-interview-v1';

async function candidateContext(userId: string, role: string, type: string, difficulty: string, focusAreas: string[]) {
  const [profile, preference, userSkills] = await Promise.all([
    db.orm.public.UserProfile.where({ userId }).first(),
    db.orm.public.UserPreference.where({ userId }).first(),
    db.orm.public.UserSkill.where({ userId }).all(),
  ]);
  const skills = (await Promise.all(userSkills.slice(0, 40).map(async (skill) =>
    (await db.orm.public.Skill.select('name').where({ id: skill.skillId }).first())?.name ?? null,
  ))).filter((name): name is string => Boolean(name));
  return { role, type, difficulty, focusAreas: focusAreas.slice(0, 10), experienceLevel: profile?.experienceLevel ?? null, skills };
}

function checkEnum(value: string, choices: readonly string[], field: string): void {
  if (!choices.includes(value)) throw new HttpError(400, 'VALIDATION_ERROR', `Unsupported interview ${field}`);
}

export async function createInterview(userId: string, input: { targetRole: string; type: typeof types[number]; difficulty: typeof difficulties[number]; questionCount: number; timeLimit?: number | null; focusAreas: string[] }) {
  checkEnum(input.type, types, 'type');
  checkEnum(input.difficulty, difficulties, 'difficulty');
  const context = await candidateContext(userId, input.targetRole, input.type, input.difficulty, input.focusAreas);
  const id = randomUUID();
  let generated: Awaited<ReturnType<typeof generateInterviewQuestions>>;
  try {
    generated = await generateInterviewQuestions(context, input.questionCount);
  } catch (error) {
    const configured = getConfiguredFeatureModel('interview_questions');
    await db.orm.public.LLMRequest.create({
      id: randomUUID(), feature: 'mock_interview_questions', provider: configured.provider, model: configured.model,
      status: 'failed', promptVersion: rubricVersion,
      errorCode: error instanceof HttpError ? error.code : 'AI_PROVIDER_UNAVAILABLE',
      metadata: { userId, interviewSessionId: id, type: input.type },
    }).catch(() => undefined);
    throw error;
  }
  const session = await db.transaction(async (tx) => {
    const created = await tx.orm.public.InterviewSession.create({
      id, userId, targetRole: input.targetRole, type: input.type, difficulty: input.difficulty,
      status: 'ready', rubricVersion, consentRecordedAt: new Date(),
    });
    await tx.orm.public.InterviewConfiguration.create({
      id: randomUUID(), sessionId: id, questionCount: input.questionCount, timeLimit: input.timeLimit ?? null,
      focusAreas: input.focusAreas, settings: { provider: generated.provider, model: generated.model },
    });
    const providerNames = [...new Set([
      ...getFeatureProviderTargets('interview_questions').map((target) => target.provider),
      ...getFeatureProviderTargets('interview_evaluation').map((target) => target.provider),
    ])].join(',') || 'unconfigured';
    await tx.orm.public.UserConsent.create({
      id: randomUUID(), userId, purpose: `mock_interview_ai:${id}`, granted: true,
      policyVersion: `mock-interview-v1:${providerNames}`,
    });
    for (const [index, question] of generated.data.questions.entries()) {
      await tx.orm.public.InterviewQuestion.create({ id: randomUUID(), sessionId: id, sequence: index + 1, ...question });
    }
    const requestId = randomUUID();
    await tx.orm.public.LLMRequest.create({
      id: requestId, feature: 'mock_interview_questions', provider: generated.provider, model: generated.model,
      status: 'completed', promptVersion: rubricVersion, inputTokens: generated.inputTokens,
      outputTokens: generated.outputTokens, latencyMs: generated.latencyMs,
      metadata: { userId, interviewSessionId: id, type: input.type, questionCount: generated.data.questions.length },
    });
    await tx.orm.public.AIUsageRecord.create({ id: randomUUID(), requestId, provider: generated.provider, model: generated.model, inputTokens: generated.inputTokens ?? 0, outputTokens: generated.outputTokens ?? 0, costMicros: generated.costMicros });
    return created;
  });
  return getInterview(userId, session.id);
}

export async function listInterviews(userId: string) {
  const sessions = await db.orm.public.InterviewSession.where({ userId }).all();
  sessions.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  return Promise.all(sessions.map(async (session) => {
    const [questions, report] = await Promise.all([
      db.orm.public.InterviewQuestion.where({ sessionId: session.id }).all(),
      db.orm.public.InterviewReport.where({ sessionId: session.id }).first(),
    ]);
    return { ...session, questionCount: questions.length, report };
  }));
}

export async function getInterview(userId: string, sessionId: string) {
  const session = await db.orm.public.InterviewSession.where({ id: sessionId, userId }).first();
  if (!session) throw new HttpError(404, 'RESOURCE_NOT_FOUND', 'Interview session not found');
  const [configuration, questions, transcripts, evaluations, report] = await Promise.all([
    db.orm.public.InterviewConfiguration.where({ sessionId }).first(),
    db.orm.public.InterviewQuestion.where({ sessionId }).all(),
    db.orm.public.InterviewTranscript.where({ sessionId }).all(),
    db.orm.public.InterviewEvaluation.where({ sessionId }).all(),
    db.orm.public.InterviewReport.where({ sessionId }).first(),
  ]);
  questions.sort((a, b) => a.sequence - b.sequence);
  transcripts.sort((a, b) => a.sequence - b.sequence);
  return { ...session, configuration, questions: await Promise.all(questions.map(async (question) => ({
    ...question,
    responses: await db.orm.public.InterviewResponse.where({ questionId: question.id }).all(),
  }))), transcripts, evaluations, report };
}

export async function beginInterview(userId: string, sessionId: string) {
  const session = await db.orm.public.InterviewSession.where({ id: sessionId, userId }).first();
  if (!session) throw new HttpError(404, 'RESOURCE_NOT_FOUND', 'Interview session not found');
  if (session.status !== 'ready') throw new HttpError(409, 'INTERVIEW_STATE_CONFLICT', 'This interview cannot be started in its current state');
  await db.orm.public.InterviewSession.where({ id: sessionId, userId }).update({ status: 'in_progress', startedAt: new Date() });
  return getInterview(userId, sessionId);
}

export async function submitInterviewAnswer(userId: string, sessionId: string, questionId: string, answerText: string, durationSec: number | null) {
  const session = await db.orm.public.InterviewSession.where({ id: sessionId, userId }).first();
  if (!session) throw new HttpError(404, 'RESOURCE_NOT_FOUND', 'Interview session not found');
  if (session.status !== 'in_progress') throw new HttpError(409, 'INTERVIEW_STATE_CONFLICT', 'This interview is not accepting answers');
  const questions = await db.orm.public.InterviewQuestion.where({ sessionId }).all();
  questions.sort((a, b) => a.sequence - b.sequence);
  const questionIndex = questions.findIndex((question) => question.id === questionId);
  if (questionIndex === -1) throw new HttpError(404, 'RESOURCE_NOT_FOUND', 'Interview question not found');
  for (const previous of questions.slice(0, questionIndex)) {
    if (!(await db.orm.public.InterviewResponse.where({ questionId: previous.id }).first())) {
      throw new HttpError(409, 'INTERVIEW_QUESTION_ORDER', 'Answer the previous question first');
    }
  }
  if (await db.orm.public.InterviewResponse.where({ questionId }).first()) throw new HttpError(409, 'INTERVIEW_ANSWER_EXISTS', 'This question has already been answered');
  return db.transaction(async (tx) => {
    const response = await tx.orm.public.InterviewResponse.create({ id: randomUUID(), questionId, answerText, durationSec, submittedAt: new Date() });
    await tx.orm.public.InterviewTranscript.create({
      id: randomUUID(), sessionId, speaker: 'interviewer', content: questions[questionIndex]!.prompt, sequence: questions[questionIndex]!.sequence * 2 - 1,
    });
    await tx.orm.public.InterviewTranscript.create({
      id: randomUUID(), sessionId, speaker: 'candidate', content: answerText, sequence: questions[questionIndex]!.sequence * 2,
    });
    return response;
  });
}

export async function completeInterview(userId: string, sessionId: string) {
  const session = await db.orm.public.InterviewSession.where({ id: sessionId, userId }).first();
  if (!session) throw new HttpError(404, 'RESOURCE_NOT_FOUND', 'Interview session not found');
  if (session.status !== 'in_progress') throw new HttpError(409, 'INTERVIEW_STATE_CONFLICT', 'This interview cannot be completed in its current state');
  const [config, questions] = await Promise.all([
    db.orm.public.InterviewConfiguration.where({ sessionId }).first(),
    db.orm.public.InterviewQuestion.where({ sessionId }).all(),
  ]);
  questions.sort((a, b) => a.sequence - b.sequence);
  const answers = await Promise.all(questions.map(async (question) => ({
    question,
    response: await db.orm.public.InterviewResponse.where({ questionId: question.id }).first(),
  })));
  if (answers.some((entry) => !entry.response?.answerText?.trim())) throw new HttpError(409, 'INTERVIEW_INCOMPLETE', 'Answer every question before requesting feedback');
  const context = await candidateContext(userId, session.targetRole, session.type, session.difficulty, Array.from(config?.focusAreas ?? []));
  let generated: Awaited<ReturnType<typeof evaluateInterview>>;
  try {
    generated = await evaluateInterview(context, answers.map(({ question, response }) => ({
      prompt: question.prompt, category: question.category, competency: question.competency, answer: response?.answerText ?? '',
    })));
  } catch (error) {
    const configured = getConfiguredFeatureModel('interview_evaluation');
    await db.orm.public.LLMRequest.create({
      id: randomUUID(), feature: 'mock_interview_evaluation', provider: configured.provider, model: configured.model,
      status: 'failed', promptVersion: rubricVersion,
      errorCode: error instanceof HttpError ? error.code : 'AI_PROVIDER_UNAVAILABLE',
      metadata: { userId, interviewSessionId: sessionId },
    }).catch(() => undefined);
    throw error;
  }
  const report = generated.data;
  await db.transaction(async (tx) => {
    for (const dimension of report.dimensions) {
      await tx.orm.public.InterviewEvaluation.create({
        id: randomUUID(), sessionId, dimension: dimension.name, score: dimension.score,
        rationale: dimension.rationale, evidence: dimension.evidence, rubricVersion,
      });
    }
    await tx.orm.public.InterviewReport.create({
      id: randomUUID(), sessionId, overallScore: report.overallScore, summary: report.summary,
      strengths: report.strengths, improvements: report.improvements, result: report,
    });
    await tx.orm.public.InterviewSession.where({ id: sessionId, userId }).update({ status: 'completed', endedAt: new Date() });
    const requestId = randomUUID();
    await tx.orm.public.LLMRequest.create({
      id: requestId, feature: 'mock_interview_evaluation', provider: generated.provider, model: generated.model,
      status: 'completed', promptVersion: rubricVersion, inputTokens: generated.inputTokens,
      outputTokens: generated.outputTokens, latencyMs: generated.latencyMs, metadata: { userId, interviewSessionId: sessionId },
    });
    await tx.orm.public.AIUsageRecord.create({ id: randomUUID(), requestId, provider: generated.provider, model: generated.model, inputTokens: generated.inputTokens ?? 0, outputTokens: generated.outputTokens ?? 0, costMicros: generated.costMicros });
  });
  return getInterview(userId, sessionId);
}

export async function abandonInterview(userId: string, sessionId: string) {
  const session = await db.orm.public.InterviewSession.where({ id: sessionId, userId }).first();
  if (!session) throw new HttpError(404, 'RESOURCE_NOT_FOUND', 'Interview session not found');
  if (!['ready', 'in_progress'].includes(session.status)) throw new HttpError(409, 'INTERVIEW_STATE_CONFLICT', 'This interview cannot be abandoned in its current state');
  return db.orm.public.InterviewSession.where({ id: sessionId, userId }).update({ status: 'abandoned', endedAt: new Date() });
}

export { statuses as interviewStatuses, types as interviewTypes, difficulties as interviewDifficulties };

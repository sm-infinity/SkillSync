import { randomUUID } from 'node:crypto';
import type { JobType } from 'bullmq';
import { z } from 'zod';
import { HttpError } from '../../lib/http.js';
import {
  createResumeDownloadUrl,
  createResumeProcessingUrl,
  createResumeUploadUrl,
  deleteResumeObject,
  validateResumeUpload,
  verifyResumeObject,
} from '../../integrations/storage/s3-compatible.js';
import { db } from '../../prisma/db.js';
import { extractResumeDocument } from '../../integrations/python/documents.js';
import { getResumeQueue } from '../../queues/resume-processing.js';
import { analyzeResumeQuality } from '../../integrations/llm/resume.js';
import { extractResumeProfile } from '../../integrations/llm/resume-profile.js';
import { getConfiguredFeatureModel, getFeatureProviderTargets } from '../../integrations/llm/gateway/provider-registry.js';
import { updateProfile } from '../profiles/service.js';
import { env } from '../../config/env.js';

export async function createResumeUpload(userId: string, input: { fileName: string; mimeType: string; fileSize: number }) {
  const { fileName, extension } = validateResumeUpload(input.fileName, input.mimeType, input.fileSize);
  const resumeId = randomUUID();
  const versionId = randomUUID();
  const objectKey = `users/${userId}/resumes/${resumeId}/${versionId}.${extension}`;
  const upload = await createResumeUploadUrl({ objectKey, mimeType: input.mimeType });
  await db.transaction(async (tx) => {
    await tx.orm.public.Resume.create({ id: resumeId, userId, title: fileName, status: 'uploaded' });
    await tx.orm.public.ResumeVersion.create({
      id: versionId,
      resumeId,
      version: 1,
      objectKey,
      originalName: fileName,
      mimeType: input.mimeType,
      fileSize: BigInt(input.fileSize),
    });
    await tx.orm.public.Resume.where({ id: resumeId, userId }).update({ currentVersionId: versionId });
  });
  return { resumeId, versionId, ...upload };
}

export async function completeResumeUpload(userId: string, resumeId: string, versionId: string, force = false) {
  const resume = await db.orm.public.Resume.where({ id: resumeId, userId, deletedAt: null }).first();
  if (!resume) throw new HttpError(404, 'RESOURCE_NOT_FOUND', 'Resume not found');
  const version = await db.orm.public.ResumeVersion.where({ id: versionId, resumeId }).first();
  if (!version || version.id !== resume.currentVersionId) throw new HttpError(404, 'RESOURCE_NOT_FOUND', 'Resume upload not found');
  await verifyResumeObject({ objectKey: version.objectKey, mimeType: version.mimeType, fileSize: Number(version.fileSize) });
  const currentJob = await db.orm.public.ResumeProcessingJob.where({ versionId }).first();
  if (currentJob?.status === 'completed' && !force) {
    return {
      id: resume.id, title: resume.title, status: resume.status,
      processingStatus: 'completed', processingJobId: currentJob.id,
      version: { id: version.id, originalName: version.originalName, mimeType: version.mimeType, fileSize: version.fileSize.toString(), uploadedAt: version.uploadedAt },
    };
  }
  const queue = getResumeQueue();
  const processingId = currentJob?.id ?? randomUUID();
  const queueJobId = force || currentJob?.status === 'failed'
    ? `${versionId}-${randomUUID()}`
    : currentJob?.queueJobId ?? versionId;
  await db.transaction(async (tx) => {
    if (currentJob) {
      await tx.orm.public.ResumeProcessingJob.where({ id: currentJob.id }).update({
        status: 'queued', queueJobId, errorCode: null, errorMessage: null,
      });
    } else {
      await tx.orm.public.ResumeProcessingJob.create({
        id: processingId,
        resumeId,
        versionId,
        status: 'queued',
        queueJobId: versionId,
      });
    }
    await tx.orm.public.ResumeVersion.where({ id: versionId, resumeId }).update({ processingStatus: 'queued' });
    await tx.orm.public.Resume.where({ id: resumeId, userId }).update({ status: 'processing' });
  });
  try {
    await queue.add('extract', { processingId, resumeId, versionId }, { jobId: queueJobId });
  } catch {
    await db.transaction(async (tx) => {
      await tx.orm.public.ResumeProcessingJob.where({ id: processingId }).update({ status: 'failed', errorCode: 'QUEUE_UNAVAILABLE' });
      await tx.orm.public.ResumeVersion.where({ id: versionId, resumeId }).update({ processingStatus: 'failed' });
      await tx.orm.public.Resume.where({ id: resumeId, userId }).update({ status: 'failed' });
    });
    throw new HttpError(503, 'QUEUE_UNAVAILABLE', 'The resume was uploaded, but processing could not be queued. Retry confirmation to try again');
  }
  return {
    id: resume.id,
    title: resume.title,
    status: 'processing',
    processingStatus: 'queued',
    processingJobId: processingId,
    version: {
      id: version.id,
      originalName: version.originalName,
      mimeType: version.mimeType,
      fileSize: version.fileSize.toString(),
      uploadedAt: version.uploadedAt,
    },
  };
}

export async function getResumeProcessingStatus(userId: string, resumeId: string) {
  const resume = await db.orm.public.Resume.where({ id: resumeId, userId, deletedAt: null }).first();
  if (!resume?.currentVersionId) throw new HttpError(404, 'RESOURCE_NOT_FOUND', 'Resume not found');
  const version = await db.orm.public.ResumeVersion.where({ id: resume.currentVersionId, resumeId }).first();
  const job = await db.orm.public.ResumeProcessingJob.where({ versionId: resume.currentVersionId }).first();
  return {
    resumeId,
    versionId: resume.currentVersionId,
    resumeStatus: resume.status,
    processingStatus: version?.processingStatus ?? 'pending',
    job: job ? {
      id: job.id,
      status: job.status,
      attempts: job.attempts,
      errorCode: job.errorCode,
      createdAt: job.createdAt,
      startedAt: job.startedAt,
      completedAt: job.completedAt,
    } : null,
  };
}

export async function analyzeResume(userId: string, resumeId: string) {
  const resume = await db.orm.public.Resume.where({ id: resumeId, userId, deletedAt: null }).first();
  if (!resume?.currentVersionId) throw new HttpError(404, 'RESOURCE_NOT_FOUND', 'Resume not found');
  return completeResumeUpload(userId, resumeId, resume.currentVersionId, true);
}

export async function getResumeAnalysis(userId: string, resumeId: string) {
  const resume = await db.orm.public.Resume.where({ id: resumeId, userId, deletedAt: null }).first();
  if (!resume?.currentVersionId) throw new HttpError(404, 'RESOURCE_NOT_FOUND', 'Resume not found');
  const versionId = resume.currentVersionId;
  const [analyses, sections, entities, resumeSkills, extractionConsents] = await Promise.all([
    db.orm.public.ResumeAnalysis.where({ versionId }).all(),
    db.orm.public.ResumeSection.where({ versionId }).all(),
    db.orm.public.ResumeExtractedEntity.where({ versionId }).all(),
    db.orm.public.ResumeSkill.where({ versionId }).all(),
    db.orm.public.UserConsent.where({ userId, purpose: `resume_profile_extraction:${resumeId}` }).all(),
  ]);
  analyses.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  sections.sort((a, b) => a.sortOrder - b.sortOrder);
  const latestExtractionConsent = extractionConsents.sort((a, b) => b.recordedAt.getTime() - a.recordedAt.getTime())[0];
  return { resumeId, versionId, status: resume.status, analysis: analyses[0] ?? null, sections, entities, profileExtractionConsentGranted: Boolean(latestExtractionConsent?.granted && !latestExtractionConsent.withdrawnAt), skills: await Promise.all(resumeSkills.map(async (item) => ({
    ...item,
    skill: await db.orm.public.Skill.where({ id: item.skillId }).first(),
  }))) };
}

const extractedExperienceSchema = z.object({
  company: z.string().trim().min(1).max(200),
  title: z.string().trim().min(1).max(200),
  location: z.string().trim().max(160).nullable(),
  startDate: z.string().date().nullable(),
  endDate: z.string().date().nullable(),
  isCurrent: z.boolean(),
  description: z.string().trim().max(5_000).nullable(),
  evidence: z.string().trim().min(1).max(300),
}).strict();
const extractedEducationSchema = z.object({
  institution: z.string().trim().min(1).max(200),
  degree: z.string().trim().max(120).nullable(),
  fieldOfStudy: z.string().trim().max(160).nullable(),
  location: z.string().trim().max(160).nullable(),
  startDate: z.string().date().nullable(),
  endDate: z.string().date().nullable(),
  graduationYear: z.number().int().min(1900).max(2200).nullable(),
  description: z.string().trim().max(2_000).nullable(),
  evidence: z.string().trim().min(1).max(300),
}).strict();

export async function generateResumeProfileExtraction(userId: string, resumeId: string, accepted: true) {
  const resume = await db.orm.public.Resume.where({ id: resumeId, userId, deletedAt: null }).first();
  if (!resume?.currentVersionId) throw new HttpError(404, 'RESOURCE_NOT_FOUND', 'Resume not found');
  if (resume.status !== 'ready') throw new HttpError(409, 'RESUME_NOT_READY', 'Wait until resume text extraction is complete');
  const versionId = resume.currentVersionId;
  const [sections, previousConsents] = await Promise.all([
    db.orm.public.ResumeSection.where({ versionId }).all(),
    db.orm.public.UserConsent.where({ userId, purpose: `resume_profile_extraction:${resumeId}` }).all(),
  ]);
  sections.sort((a, b) => a.sortOrder - b.sortOrder);
  const text = sections.map((section) => section.content).join('\n\n').trim();
  if (!text) throw new HttpError(409, 'RESUME_TEXT_MISSING', 'No extracted text is available for this resume');
  const extractionPolicyVersion = `resume-profile-extraction-v1:${getFeatureProviderTargets('resume_profile_extraction').map((item) => item.provider).join(',') || 'unconfigured'}`;
  const priorConsent = previousConsents.sort((a, b) => b.recordedAt.getTime() - a.recordedAt.getTime())[0];
  if (!priorConsent || !priorConsent.granted || priorConsent.withdrawnAt || priorConsent.policyVersion !== extractionPolicyVersion) {
    if (accepted !== true) throw new HttpError(400, 'CONSENT_REQUIRED', 'Consent is required before sending resume text for profile extraction');
    await db.orm.public.UserConsent.create({
      id: randomUUID(), userId, purpose: `resume_profile_extraction:${resumeId}`, granted: true, policyVersion: extractionPolicyVersion,
    });
  }

  const requestId = randomUUID();
  let generated: Awaited<ReturnType<typeof extractResumeProfile>>;
  try {
    generated = await extractResumeProfile(text);
  } catch (error) {
    const configured = getConfiguredFeatureModel('resume_profile_extraction');
    await db.orm.public.LLMRequest.create({
      id: requestId, feature: 'resume_profile_extraction', provider: configured.provider, model: configured.model,
      status: 'failed', promptVersion: 'resume-profile-extraction-v1', errorCode: error instanceof HttpError ? error.code : 'AI_PROVIDER_ERROR',
      metadata: { userId, resumeId, versionId },
    }).catch(() => undefined);
    throw error;
  }

  const candidates: Array<{ entityType: string; value: string; evidence: string }> = [];
  for (const [field, item] of Object.entries(generated.data).slice(0, 4)) {
    if (item && !Array.isArray(item) && typeof item === 'object' && 'value' in item && typeof item.value === 'string') {
      candidates.push({ entityType: `profile.${field}`, value: item.value, evidence: typeof item.evidence === 'string' ? item.evidence : '' });
    }
  }
  for (const skill of generated.data.skills) candidates.push({ entityType: 'skill', value: skill.name, evidence: skill.evidence });
  for (const experience of generated.data.experience) candidates.push({ entityType: 'experience', value: JSON.stringify(experience), evidence: experience.evidence });
  for (const education of generated.data.education) candidates.push({ entityType: 'education', value: JSON.stringify(education), evidence: education.evidence });

  await db.transaction(async (tx) => {
    const existing = await tx.orm.public.ResumeExtractedEntity.where({ versionId }).all();
    const normalizeCandidate = (value: string) => value.normalize('NFKC').toLocaleLowerCase().replace(/\s+/g, ' ').trim();
    const confirmedValues = new Set(existing.filter((entity) => entity.verified).map((entity) => `${entity.entityType}:${normalizeCandidate(entity.value)}`));
    for (const entity of existing) if (!entity.verified) await tx.orm.public.ResumeExtractedEntity.where({ id: entity.id }).delete();
    for (const candidate of candidates.filter((item) => !confirmedValues.has(`${item.entityType}:${normalizeCandidate(item.value)}`))) {
      await tx.orm.public.ResumeExtractedEntity.create({
        id: randomUUID(), versionId, entityType: candidate.entityType, value: candidate.value,
        verified: false, provenance: { provider: generated.provider, model: generated.model, evidence: candidate.evidence, promptVersion: 'resume-profile-extraction-v1' },
      });
    }
    await tx.orm.public.LLMRequest.create({
      id: requestId, feature: 'resume_profile_extraction', provider: generated.provider, model: generated.model,
      status: 'completed', promptVersion: 'resume-profile-extraction-v1', inputTokens: generated.inputTokens,
      outputTokens: generated.outputTokens, latencyMs: generated.latencyMs, metadata: { userId, resumeId, versionId, entityCount: candidates.filter((item) => !confirmedValues.has(`${item.entityType}:${normalizeCandidate(item.value)}`)).length },
    });
    await tx.orm.public.AIUsageRecord.create({
      id: randomUUID(), requestId, provider: generated.provider, model: generated.model,
      inputTokens: generated.inputTokens ?? 0, outputTokens: generated.outputTokens ?? 0,
      costMicros: generated.costMicros,
    });
  });
  return getResumeAnalysis(userId, resumeId);
}

export async function confirmResumeEntity(userId: string, resumeId: string, entityId: string, requestedValue: string) {
  const resume = await db.orm.public.Resume.where({ id: resumeId, userId, deletedAt: null }).first();
  if (!resume?.currentVersionId) throw new HttpError(404, 'RESOURCE_NOT_FOUND', 'Resume not found');
  const entity = await db.orm.public.ResumeExtractedEntity.where({ id: entityId, versionId: resume.currentVersionId }).first();
  if (!entity) throw new HttpError(404, 'RESOURCE_NOT_FOUND', 'Extracted resume detail not found');
  if (entity.verified) return entity;
  const value = requestedValue.trim();
  if (!value || value.length > 10_000) throw new HttpError(400, 'VALIDATION_ERROR', 'value must contain 1 to 10000 characters');
  let appliedRecordId: string | null = null;

  if (entity.entityType.startsWith('profile.')) {
    const field = entity.entityType.slice('profile.'.length);
    const limits: Record<string, number> = { fullName: 160, headline: 180, phone: 40, location: 160 };
    if (!(field in limits) || value.length > limits[field]!) throw new HttpError(400, 'INVALID_ENTITY_TYPE', 'This extracted profile field cannot be confirmed');
    await updateProfile(userId, { [field]: value });
    appliedRecordId = userId;
  } else if (entity.entityType === 'skill') {
    if (value.length > 120) throw new HttpError(400, 'VALIDATION_ERROR', 'Skill name must be at most 120 characters');
    const normalized = value.normalize('NFKC').toLocaleLowerCase().replace(/\s+/g, ' ').trim();
    const [skills, aliases] = await Promise.all([db.orm.public.Skill.all(), db.orm.public.SkillAlias.all()]);
    const skill = skills.find((item) => item.normalized === normalized) ?? (() => {
      const alias = aliases.find((item) => item.normalized === normalized);
      return alias ? skills.find((item) => item.id === alias.skillId) : undefined;
    })();
    if (!skill) throw new HttpError(400, 'UNKNOWN_SKILL', 'Choose a skill from the SkillSync catalog before confirming this item');
    await db.transaction(async (tx) => {
      const userSkill = await tx.orm.public.UserSkill.where({ userId, skillId: skill.id, source: 'extracted' }).first();
      if (userSkill) await tx.orm.public.UserSkill.where({ id: userSkill.id }).update({ isVerified: true });
      else await tx.orm.public.UserSkill.create({ id: randomUUID(), userId, skillId: skill.id, source: 'extracted', isVerified: true });
      const resumeSkill = await tx.orm.public.ResumeSkill.where({ versionId: resume.currentVersionId!, skillId: skill.id }).first();
      const provenance = entity.provenance && typeof entity.provenance === 'object' && !Array.isArray(entity.provenance) ? entity.provenance as Record<string, unknown> : {};
      if (resumeSkill) await tx.orm.public.ResumeSkill.where({ id: resumeSkill.id }).update({ evidence: typeof provenance.evidence === 'string' ? provenance.evidence : null, confidence: null });
      else await tx.orm.public.ResumeSkill.create({ id: randomUUID(), versionId: resume.currentVersionId!, skillId: skill.id, evidence: typeof provenance.evidence === 'string' ? provenance.evidence : null, confidence: null });
      await tx.orm.public.SkillEvidence.create({
        id: randomUUID(), skillId: skill.id, sourceType: 'resume', sourceId: resume.currentVersionId,
        excerpt: typeof provenance.evidence === 'string' ? provenance.evidence : null,
        provenance: { resumeId, entityId, candidateConfirmed: true },
      });
    });
    appliedRecordId = skill.id;
  } else if (entity.entityType === 'experience') {
    let parsed: unknown;
    try { parsed = JSON.parse(value); } catch { throw new HttpError(400, 'VALIDATION_ERROR', 'Experience details must be valid JSON'); }
    const result = extractedExperienceSchema.safeParse(parsed);
    if (!result.success) throw new HttpError(400, 'VALIDATION_ERROR', 'Correct the company, title, dates, and current role fields before confirming');
    const { evidence: _evidence, ...fields } = result.data;
    const startDate = fields.startDate ? new Date(`${fields.startDate}T00:00:00.000Z`) : null;
    const endDate = fields.endDate ? new Date(`${fields.endDate}T00:00:00.000Z`) : null;
    const matching = (await db.orm.public.Experience.where({ userId }).all()).find((row) => row.company.toLocaleLowerCase() === fields.company.toLocaleLowerCase() && row.title.toLocaleLowerCase() === fields.title.toLocaleLowerCase() && (row.startDate?.toISOString().slice(0, 10) ?? null) === (fields.startDate ?? null));
    const dateFields = { ...fields, startDate, endDate };
    const record = matching
      ? await db.orm.public.Experience.where({ id: matching.id, userId }).update(dateFields)
      : await db.orm.public.Experience.create({ id: randomUUID(), userId, ...dateFields });
    if (!record) throw new HttpError(409, 'PROFILE_RECORD_CHANGED', 'The experience record changed before it could be confirmed');
    appliedRecordId = record.id;
  } else if (entity.entityType === 'education') {
    let parsed: unknown;
    try { parsed = JSON.parse(value); } catch { throw new HttpError(400, 'VALIDATION_ERROR', 'Education details must be valid JSON'); }
    const result = extractedEducationSchema.safeParse(parsed);
    if (!result.success) throw new HttpError(400, 'VALIDATION_ERROR', 'Correct the institution, degree, dates, and graduation year before confirming');
    const { evidence: _evidence, ...fields } = result.data;
    const startDate = fields.startDate ? new Date(`${fields.startDate}T00:00:00.000Z`) : null;
    const endDate = fields.endDate ? new Date(`${fields.endDate}T00:00:00.000Z`) : null;
    const matching = (await db.orm.public.Education.where({ userId }).all()).find((row) => row.institution.toLocaleLowerCase() === fields.institution.toLocaleLowerCase() && (row.degree ?? '').toLocaleLowerCase() === (fields.degree ?? '').toLocaleLowerCase() && row.graduationYear === fields.graduationYear);
    const dateFields = { ...fields, startDate, endDate };
    const record = matching
      ? await db.orm.public.Education.where({ id: matching.id, userId }).update(dateFields)
      : await db.orm.public.Education.create({ id: randomUUID(), userId, ...dateFields });
    if (!record) throw new HttpError(409, 'PROFILE_RECORD_CHANGED', 'The education record changed before it could be confirmed');
    appliedRecordId = record.id;
  } else {
    throw new HttpError(400, 'INVALID_ENTITY_TYPE', 'This extracted resume detail cannot be confirmed');
  }

  const provenance = entity.provenance && typeof entity.provenance === 'object' && !Array.isArray(entity.provenance) ? entity.provenance as Record<string, unknown> : {};
  return db.orm.public.ResumeExtractedEntity.where({ id: entity.id, versionId: resume.currentVersionId }).update({
    value,
    verified: true,
    provenance: { ...provenance, candidateConfirmedAt: new Date().toISOString(), appliedRecordId },
  });
}

export async function dismissResumeEntity(userId: string, resumeId: string, entityId: string) {
  const resume = await db.orm.public.Resume.where({ id: resumeId, userId, deletedAt: null }).first();
  if (!resume?.currentVersionId) throw new HttpError(404, 'RESOURCE_NOT_FOUND', 'Resume not found');
  const entity = await db.orm.public.ResumeExtractedEntity.where({ id: entityId, versionId: resume.currentVersionId }).first();
  if (!entity) throw new HttpError(404, 'RESOURCE_NOT_FOUND', 'Extracted resume detail not found');
  if (entity.verified) throw new HttpError(409, 'ENTITY_ALREADY_CONFIRMED', 'Confirmed resume details cannot be dismissed here');
  await db.orm.public.ResumeExtractedEntity.where({ id: entityId, versionId: resume.currentVersionId }).delete();
  return { dismissed: true };
}

export async function withdrawResumeProfileExtraction(userId: string, resumeId: string) {
  const resume = await db.orm.public.Resume.where({ id: resumeId, userId, deletedAt: null }).first();
  if (!resume?.currentVersionId) throw new HttpError(404, 'RESOURCE_NOT_FOUND', 'Resume not found');
  const [consents, entities] = await Promise.all([
    db.orm.public.UserConsent.where({ userId, purpose: `resume_profile_extraction:${resumeId}`, granted: true }).all(),
    db.orm.public.ResumeExtractedEntity.where({ versionId: resume.currentVersionId }).all(),
  ]);
  await db.transaction(async (tx) => {
    for (const entity of entities) if (!entity.verified) await tx.orm.public.ResumeExtractedEntity.where({ id: entity.id }).delete();
    for (const consent of consents) await tx.orm.public.UserConsent.where({ id: consent.id, userId }).update({ granted: false, withdrawnAt: new Date() });
  });
  return { withdrawn: true, deletedUnconfirmedEntityCount: entities.filter((entity) => !entity.verified).length };
}

export async function generateResumeQualityAnalysis(userId: string, resumeId: string, accepted: true, requestedTargetRole?: string) {
  const resume = await db.orm.public.Resume.where({ id: resumeId, userId, deletedAt: null }).first();
  if (!resume?.currentVersionId) throw new HttpError(404, 'RESOURCE_NOT_FOUND', 'Resume not found');
  if (resume.status !== 'ready') throw new HttpError(409, 'RESUME_NOT_READY', 'Wait until resume text extraction is complete');
  const versionId = resume.currentVersionId;
  const [sections, preference, consents] = await Promise.all([
    db.orm.public.ResumeSection.where({ versionId }).all(),
    db.orm.public.UserPreference.where({ userId }).first(),
    db.orm.public.UserConsent.where({ userId, purpose: `resume_ai_analysis:${resumeId}` }).all(),
  ]);
  sections.sort((a, b) => a.sortOrder - b.sortOrder);
  const text = sections.map((section) => section.content).join('\n\n').trim();
  if (!text) throw new HttpError(409, 'RESUME_TEXT_MISSING', 'No extracted text is available for this resume');
  const role = requestedTargetRole?.trim() || preference?.preferredRoles[0]?.trim() || null;
  const consent = consents.sort((a, b) => b.recordedAt.getTime() - a.recordedAt.getTime())[0];
  const qualityPolicyVersion = `resume-ai-v1:${getFeatureProviderTargets('resume_quality').map((item) => item.provider).join(',') || 'unconfigured'}`;
  if (!consent || !consent.granted || consent.withdrawnAt || consent.policyVersion !== qualityPolicyVersion) {
    if (accepted !== true) throw new HttpError(400, 'CONSENT_REQUIRED', 'Consent is required before sending resume text for AI analysis');
    await db.orm.public.UserConsent.create({
      id: randomUUID(), userId, purpose: `resume_ai_analysis:${resumeId}`, granted: true, policyVersion: qualityPolicyVersion,
    });
  }

  const requestId = randomUUID();
  const analysisVersion = `resume-quality-v1-${Date.now()}-${randomUUID().slice(0, 8)}`;
  let generated: Awaited<ReturnType<typeof analyzeResumeQuality>>;
  try {
    generated = await analyzeResumeQuality({ text, targetRole: role });
  } catch (error) {
    const configured = getConfiguredFeatureModel('resume_quality');
    await db.orm.public.LLMRequest.create({
      id: requestId, feature: 'resume_quality_analysis', provider: configured.provider, model: configured.model,
      status: 'failed', promptVersion: 'resume-quality-v1', errorCode: error instanceof HttpError ? error.code : 'AI_PROVIDER_ERROR',
      metadata: { userId, resumeId, versionId },
    }).catch(() => undefined);
    throw error;
  }

  const created = await db.transaction(async (tx) => {
    const analysis = await tx.orm.public.ResumeAnalysis.create({
      id: randomUUID(), versionId, analysisVersion, modelProvider: generated.provider, modelName: generated.model,
      overallScore: generated.result.overallScore, result: generated.result,
    });
    await tx.orm.public.LLMRequest.create({
      id: requestId, feature: 'resume_quality_analysis', provider: generated.provider, model: generated.model,
      status: 'completed', promptVersion: 'resume-quality-v1', inputTokens: generated.inputTokens,
      outputTokens: generated.outputTokens, latencyMs: generated.latencyMs,
      metadata: { userId, resumeId, versionId, targetRole: role },
    });
    await tx.orm.public.AIUsageRecord.create({
      id: randomUUID(), requestId, provider: generated.provider, model: generated.model,
      inputTokens: generated.inputTokens ?? 0, outputTokens: generated.outputTokens ?? 0,
      costMicros: generated.costMicros,
    });
    return analysis;
  });
  return created;
}

export async function withdrawResumeQualityAnalysis(userId: string, resumeId: string) {
  const resume = await db.orm.public.Resume.where({ id: resumeId, userId, deletedAt: null }).first();
  if (!resume?.currentVersionId) throw new HttpError(404, 'RESOURCE_NOT_FOUND', 'Resume not found');
  const [consents, analyses] = await Promise.all([
    db.orm.public.UserConsent.where({ userId, purpose: `resume_ai_analysis:${resumeId}`, granted: true }).all(),
    db.orm.public.ResumeAnalysis.where({ versionId: resume.currentVersionId }).all(),
  ]);
  await db.transaction(async (tx) => {
    await tx.orm.public.ResumeAnalysis.where({ versionId: resume.currentVersionId! }).delete();
    for (const consent of consents) {
      await tx.orm.public.UserConsent.where({ id: consent.id, userId }).update({ granted: false, withdrawnAt: new Date() });
    }
  });
  return { withdrawn: true, deletedAnalysisCount: analyses.length };
}

export async function processResume(input: { processingId: string; resumeId: string; versionId: string }) {
  const processing = await db.orm.public.ResumeProcessingJob.where({ id: input.processingId, resumeId: input.resumeId, versionId: input.versionId }).first();
  if (!processing) throw new Error('Resume processing record not found');
  const resume = await db.orm.public.Resume.where({ id: input.resumeId, deletedAt: null }).first();
  if (!resume) throw new Error('Resume not found');
  const version = await db.orm.public.ResumeVersion.where({ id: input.versionId, resumeId: input.resumeId }).first();
  if (!version) throw new Error('Resume version not found');
  await db.orm.public.ResumeProcessingJob.where({ id: processing.id }).update({
    status: 'processing', attempts: processing.attempts + 1, startedAt: new Date(), errorCode: null, errorMessage: null,
  });
  await db.orm.public.ResumeVersion.where({ id: version.id }).update({ processingStatus: 'processing' });
  const downloadUrl = await createResumeProcessingUrl(version.objectKey);
  const extracted = await extractResumeDocument({
    downloadUrl,
    mimeType: version.mimeType,
    fileSize: Number(version.fileSize),
    traceId: input.processingId.replaceAll('-', ''),
  });
  await db.transaction(async (tx) => {
    await tx.orm.public.ResumeSection.where({ versionId: version.id }).delete();
    for (const [index, page] of extracted.pages.entries()) {
      await tx.orm.public.ResumeSection.create({
        id: randomUUID(), versionId: version.id, sectionType: 'page', content: page.text,
        pageNumber: page.page_number, sortOrder: index,
        provenance: { extractionMethod: page.extraction_method, characterCount: page.character_count },
      });
    }
    await tx.orm.public.ResumeProcessingJob.where({ id: processing.id }).update({ status: 'completed', completedAt: new Date() });
    await tx.orm.public.ResumeVersion.where({ id: version.id }).update({ processingStatus: 'completed' });
    await tx.orm.public.Resume.where({ id: input.resumeId }).update({ status: 'ready' });
    await tx.orm.public.Notification.create({
      id: randomUUID(), userId: resume.userId, type: 'resume_processed',
      title: 'Your resume is ready', body: 'Resume processing is complete. Review the extracted details in your resume library.',
      metadata: { resumeId: input.resumeId },
    });
  });
  return { pageCount: extracted.page_count, characterCount: extracted.character_count, extractionMethod: extracted.extraction_method };
}

export async function failResumeProcessing(input: { processingId: string; resumeId: string; versionId: string }, errorCode: string, exhausted: boolean) {
  const status = exhausted ? 'failed' : 'queued';
  const resume = exhausted ? await db.orm.public.Resume.where({ id: input.resumeId }).first() : null;
  await db.transaction(async (tx) => {
    await tx.orm.public.ResumeProcessingJob.where({ id: input.processingId }).update({
      status,
      errorCode: exhausted ? errorCode : null,
      errorMessage: exhausted ? 'The document could not be processed. Retry from your resume library.' : null,
      completedAt: exhausted ? new Date() : null,
    });
    await tx.orm.public.ResumeVersion.where({ id: input.versionId, resumeId: input.resumeId }).update({ processingStatus: status });
    await tx.orm.public.Resume.where({ id: input.resumeId }).update({ status: exhausted ? 'failed' : 'processing' });
    if (exhausted && resume) {
      await tx.orm.public.Notification.create({
        id: randomUUID(), userId: resume.userId, type: 'resume_processing_failed',
        title: 'Resume processing needs attention', body: 'We could not process this file. Check it and retry from your resume library.',
        metadata: { resumeId: input.resumeId },
      });
    }
  });
}

export async function listResumes(userId: string) {
  const resumes = await db.orm.public.Resume.where({ userId, deletedAt: null }).all();
  resumes.sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
  return Promise.all(resumes.map(async (resume) => {
    const version = resume.currentVersionId
      ? await db.orm.public.ResumeVersion.where({ id: resume.currentVersionId, resumeId: resume.id }).first()
      : null;
    return {
      id: resume.id,
      title: resume.title,
      status: resume.status,
      createdAt: resume.createdAt,
      updatedAt: resume.updatedAt,
      currentVersion: version ? {
        id: version.id,
        version: version.version,
        originalName: version.originalName,
        mimeType: version.mimeType,
        fileSize: version.fileSize.toString(),
        uploadedAt: version.uploadedAt,
        processingStatus: version.processingStatus,
      } : null,
    };
  }));
}

export async function getResumeDownload(userId: string, resumeId: string) {
  const resume = await db.orm.public.Resume.where({ id: resumeId, userId, deletedAt: null }).first();
  if (!resume?.currentVersionId) throw new HttpError(404, 'RESOURCE_NOT_FOUND', 'Resume not found');
  const version = await db.orm.public.ResumeVersion.where({ id: resume.currentVersionId, resumeId }).first();
  if (!version) throw new HttpError(404, 'RESOURCE_NOT_FOUND', 'Resume file not found');
  const downloadUrl = await createResumeDownloadUrl(version.objectKey, version.originalName, version.mimeType);
  return { downloadUrl, expiresIn: 300, fileName: version.originalName };
}

export async function deleteResume(userId: string, resumeId: string) {
  const resume = await db.orm.public.Resume.where({ id: resumeId, userId, deletedAt: null }).first();
  if (!resume) throw new HttpError(404, 'RESOURCE_NOT_FOUND', 'Resume not found');
  const versions = await db.orm.public.ResumeVersion.where({ resumeId }).all();
  if (env.redisUrl) {
    try {
      const queue = getResumeQueue();
      const [active, removable] = await Promise.all([
        queue.getJobs(['active'], 0, -1, true),
        queue.getJobs(['waiting', 'paused' as JobType, 'delayed', 'waiting-children', 'prioritized', 'completed', 'failed'], 0, -1, true),
      ]);
      if (active.some((job) => job.data.resumeId === resumeId)) {
        throw new HttpError(409, 'RESUME_PROCESSING_IN_PROGRESS', 'Wait until this resume finishes processing, then retry deletion');
      }
      await Promise.all(removable.filter((job) => job.data.resumeId === resumeId).map((job) => job.remove()));
    } catch (error) {
      if (error instanceof HttpError) throw error;
      throw new HttpError(503, 'QUEUE_UNAVAILABLE', 'Could not stop queued resume work. Retry deletion');
    }
  }
  try {
    for (const version of versions) {
      await deleteResumeObject(version.objectKey);
      if (version.extractedTextKey) await deleteResumeObject(version.extractedTextKey);
    }
  } catch {
    throw new HttpError(502, 'OBJECT_STORAGE_ERROR', 'The resume file could not be deleted. Please retry');
  }
  await db.transaction(async (tx) => {
    const versionIds = versions.map((version) => version.id);
    await tx.orm.public.Resume.where({ id: resumeId, userId }).update({
      deletedAt: new Date(),
      status: 'archived',
      currentVersionId: null,
    });
    if (versionIds.length) await tx.orm.public.SkillEvidence.where({ sourceType: 'resume', sourceId: { in: versionIds } }).delete();
    await tx.orm.public.ResumeVersion.where({ resumeId }).delete();
    const purposes = [`resume_profile_extraction:${resumeId}`, `resume_ai_analysis:${resumeId}`];
    for (const purpose of purposes) {
      const consents = await tx.orm.public.UserConsent.where({ userId, purpose, granted: true }).all();
      for (const consent of consents) {
        await tx.orm.public.UserConsent.where({ id: consent.id, userId }).update({ granted: false, withdrawnAt: new Date() });
      }
    }
  });
}

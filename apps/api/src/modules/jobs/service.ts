import { randomUUID } from 'node:crypto';
import { db } from '../../prisma/db.js';
import { HttpError } from '../../lib/http.js';
import { loadJobSalaries, searchVerifiedJobsHybrid } from '../../prisma/raw-db.js';
import { isEntryLevelJob } from './job-filters.js';

type Status = 'interested' | 'saved' | 'applied' | 'assessment' | 'interview' | 'offer' | 'rejected' | 'withdrawn';
const statuses = ['interested', 'saved', 'applied', 'assessment', 'interview', 'offer', 'rejected', 'withdrawn'] as const;
type JobFilters = {
  query?: string;
  company?: string;
  location?: string;
  arrangement?: 'remote' | 'hybrid' | 'onsite' | 'unknown';
  employmentType?: 'full_time' | 'part_time' | 'contract' | 'internship' | 'temporary';
  entryLevel?: boolean;
  salaryMin?: number;
  salaryMax?: number;
};

export async function listActiveJobs(filters: JobFilters = {}, maxResults = 100) {
  const [rows, companies, sources, searchRanking] = await Promise.all([
    db.orm.public.Job.where({ status: 'active' }).all(),
    db.orm.public.Company.all(),
    db.orm.public.JobSource.all(),
    filters.query ? searchVerifiedJobsHybrid(filters.query, 10_000) : Promise.resolve(null),
  ]);
  const companyNames = new Map(companies.map((company) => [company.id, company.name]));
  const sourceNames = new Map(sources.map((source) => [source.id, source.name]));
  const salaries = await loadJobSalaries(rows.map((job) => job.id));
  const now = Date.now();
  const freshnessCutoff = now - 7 * 24 * 60 * 60 * 1_000;
  const active = rows.filter((job) => job.lastVerifiedAt && new Date(job.lastVerifiedAt).getTime() >= freshnessCutoff)
    .filter((job) => !job.expiresAt || new Date(job.expiresAt).getTime() > now)
    .filter((job) => !searchRanking || searchRanking.has(job.id))
    .filter((job) => !filters.company || (job.companyId ? companyNames.get(job.companyId) ?? '' : '').toLocaleLowerCase().includes(filters.company.toLocaleLowerCase()))
    .filter((job) => !filters.location || `${job.location ?? ''} ${job.country ?? ''}`.toLocaleLowerCase().includes(filters.location.toLocaleLowerCase()))
    .filter((job) => !filters.arrangement || job.arrangement === filters.arrangement)
    .filter((job) => !filters.employmentType || job.employmentType === filters.employmentType)
    .filter((job) => !filters.entryLevel || isEntryLevelJob(job))
    .filter((job) => filters.salaryMin === undefined || (salaries.get(job.id)?.salaryMax !== null && salaries.get(job.id)?.salaryMax !== undefined && salaries.get(job.id)!.salaryMax! >= filters.salaryMin!))
    .filter((job) => filters.salaryMax === undefined || (salaries.get(job.id)?.salaryMin !== null && salaries.get(job.id)?.salaryMin !== undefined && salaries.get(job.id)!.salaryMin! <= filters.salaryMax!))
    .sort((left, right) => searchRanking
      ? (searchRanking.get(right.id) ?? 0) - (searchRanking.get(left.id) ?? 0)
      : new Date(right.publishedAt ?? right.lastVerifiedAt ?? right.createdAt).getTime() - new Date(left.publishedAt ?? left.lastVerifiedAt ?? left.createdAt).getTime())
    .slice(0, Math.max(1, Math.min(10_000, Math.floor(maxResults))));
  return active.map((job) => ({
    ...job,
    ...(salaries.get(job.id) ?? { salaryMin: null, salaryMax: null }),
    companyName: job.companyId ? companyNames.get(job.companyId) ?? null : null,
    sourceName: sourceNames.get(job.sourceId) ?? null,
  }));
}

export async function getActiveJob(jobId: string) {
  const job = await db.orm.public.Job.where({ id: jobId, status: 'active' }).first();
  if (!job || !job.lastVerifiedAt || Date.now() - new Date(job.lastVerifiedAt).getTime() > 7 * 24 * 60 * 60 * 1_000 || (job.expiresAt && new Date(job.expiresAt).getTime() <= Date.now())) {
    throw new HttpError(404, 'RESOURCE_NOT_FOUND', 'Verified active job not found');
  }
  const [company, source, jobSkills] = await Promise.all([
    job.companyId ? db.orm.public.Company.where({ id: job.companyId }).first() : Promise.resolve(null),
    db.orm.public.JobSource.where({ id: job.sourceId }).first(),
    db.orm.public.JobSkill.where({ jobId }).all(),
  ]);
  const skills = await Promise.all(jobSkills.map(async (jobSkill) => ({
    required: jobSkill.isRequired,
    importance: jobSkill.importance,
    name: (await db.orm.public.Skill.where({ id: jobSkill.skillId }).first())?.name ?? null,
  })));
  const salaries = await loadJobSalaries([job.id]);
  return { ...job, ...(salaries.get(job.id) ?? { salaryMin: null, salaryMax: null }), companyName: company?.name ?? null, sourceName: source?.name ?? null, skills: skills.filter((skill) => skill.name !== null) };
}

export async function listSavedJobs(userId: string) {
  const saved = await db.orm.public.SavedJob.where({ userId }).all();
  const now = Date.now();
  const freshnessCutoff = now - 7 * 24 * 60 * 60 * 1_000;
  const jobs = await Promise.all(saved.map(async (entry) => {
    const job = await db.orm.public.Job.where({ id: entry.jobId }).first();
    const available = Boolean(job && job.status === 'active' && job.lastVerifiedAt
      && job.lastVerifiedAt.getTime() >= freshnessCutoff && (!job.expiresAt || job.expiresAt.getTime() > now));
    return { savedAt: entry.createdAt, available, job: job ? {
      ...job,
      companyName: job.companyId ? (await db.orm.public.Company.where({ id: job.companyId }).first())?.name ?? null : null,
    } : null };
  }));
  const salaries = await loadJobSalaries(jobs.flatMap((entry) => entry.job ? [entry.job.id] : []));
  for (const entry of jobs) {
    if (entry.job) Object.assign(entry.job, salaries.get(entry.job.id) ?? { salaryMin: null, salaryMax: null });
  }
  return jobs.filter((entry) => entry.job !== null);
}

export async function saveJob(userId: string, jobId: string) {
  await getActiveJob(jobId);
  const current = await db.orm.public.SavedJob.where({ userId, jobId }).first();
  if (current) return current;
  try {
    return await db.orm.public.SavedJob.create({ id: randomUUID(), userId, jobId });
  } catch (error) {
    const raced = await db.orm.public.SavedJob.where({ userId, jobId }).first();
    if (raced) return raced;
    throw error;
  }
}

export async function unsaveJob(userId: string, jobId: string) {
  const saved = await db.orm.public.SavedJob.where({ userId, jobId }).first();
  if (!saved) return;
  await db.orm.public.SavedJob.where({ userId, jobId }).delete();
}

export async function listApplications(userId: string) {
  const rows = await db.orm.public.Application.where({ userId }).all();
  const applications = await Promise.all(rows.map(async (application) => {
    const [events, notes] = await Promise.all([
      db.orm.public.ApplicationEvent.where({ applicationId: application.id }).all(),
      db.orm.public.ApplicationNote.where({ applicationId: application.id }).all(),
    ]);
    return {
      ...application,
      events: events.sort((left, right) => new Date(right.occurredAt).getTime() - new Date(left.occurredAt).getTime()),
      notes: notes.sort((left, right) => new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime()),
    };
  }));
  return applications.sort((left, right) => new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime());
}

export async function createApplication(userId: string, fields: {
  companyName: string;
  jobTitle: string;
  applicationUrl?: string | null;
  jobId?: string | null;
  status?: Status;
  appliedAt?: Date | null;
  nextStepAt?: Date | null;
}) {
  if (fields.jobId) {
    await getActiveJob(fields.jobId);
  }
  const status = fields.status ?? 'interested';
  return db.transaction(async (tx) => {
    const application = await tx.orm.public.Application.create({ id: randomUUID(), userId, status, ...fields });
    await tx.orm.public.ApplicationEvent.create({ id: randomUUID(), applicationId: application.id, fromStatus: null, toStatus: status, note: 'Application created' });
    return application;
  });
}

async function requireOwnedApplication(userId: string, id: string) {
  const application = await db.orm.public.Application.where({ id, userId }).first();
  if (!application) throw new HttpError(404, 'RESOURCE_NOT_FOUND', 'Application not found');
  return application;
}

export async function updateApplication(userId: string, id: string, fields: {
  status?: Status;
  applicationUrl?: string | null;
  appliedAt?: Date | null;
  nextStepAt?: Date | null;
  eventNote?: string | null;
}) {
  const current = await requireOwnedApplication(userId, id);
  if (Object.keys(fields).length === 0) return current;
  const { eventNote, ...updates } = fields;
  const changedStatus = fields.status !== undefined && fields.status !== current.status;
  if (Object.keys(updates).length === 0) return current;
  return db.transaction(async (tx) => {
    if (changedStatus && fields.status) {
      const count = await tx.orm.public.Application.where({ id, userId, status: current.status }).updateMany(updates);
      if (!count) throw new HttpError(409, 'APPLICATION_STATE_CONFLICT', 'The application changed before this status update was saved');
    } else {
      await tx.orm.public.Application.where({ id, userId }).update(updates);
    }
    if (changedStatus && fields.status) {
      await tx.orm.public.ApplicationEvent.create({ id: randomUUID(), applicationId: id, fromStatus: current.status, toStatus: fields.status, note: eventNote ?? null });
    }
    return tx.orm.public.Application.where({ id, userId }).first();
  });
}

export async function addApplicationNote(userId: string, applicationId: string, body: string) {
  await requireOwnedApplication(userId, applicationId);
  return db.orm.public.ApplicationNote.create({ id: randomUUID(), applicationId, body });
}

export async function deleteApplicationNote(userId: string, applicationId: string, noteId: string) {
  await requireOwnedApplication(userId, applicationId);
  const note = await db.orm.public.ApplicationNote.where({ id: noteId, applicationId }).first();
  if (!note) throw new HttpError(404, 'RESOURCE_NOT_FOUND', 'Application note not found');
  await db.orm.public.ApplicationNote.where({ id: noteId, applicationId }).delete();
}

export async function deleteApplication(userId: string, id: string) {
  await requireOwnedApplication(userId, id);
  await db.orm.public.Application.where({ id, userId }).delete();
}

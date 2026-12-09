import type { Education, Experience, Project } from '../../../generated/prisma/client.js';
import { db } from '../../prisma/db.js';
import { HttpError } from '../../lib/http.js';

type DateInputFields<T> = Omit<T, 'startDate' | 'endDate'> & { startDate?: string | null; endDate?: string | null };
type EducationFields = Partial<DateInputFields<Pick<Education,
  'institution' | 'degree' | 'fieldOfStudy' | 'location' | 'startDate' | 'endDate' |
  'graduationYear' | 'grade' | 'isCurrent' | 'description'>>> & Pick<Education, 'institution'>;
type ExperienceFields = Partial<DateInputFields<Pick<Experience,
  'company' | 'title' | 'location' | 'employmentType' | 'startDate' | 'endDate' |
  'isCurrent' | 'description'>>> & Pick<Experience, 'company' | 'title'>;
type ProjectFields = Partial<DateInputFields<Pick<Project,
  'name' | 'description' | 'role' | 'projectUrl' | 'repositoryUrl' |
  'startDate' | 'endDate' | 'technologies'>>> & Pick<Project, 'name'>;

function toDatabaseDates<T extends { startDate?: string | null; endDate?: string | null }>(fields: T) {
  return {
    ...fields,
    ...(fields.startDate === undefined ? {} : { startDate: fields.startDate === null ? null : new Date(`${fields.startDate}T00:00:00.000Z`) }),
    ...(fields.endDate === undefined ? {} : { endDate: fields.endDate === null ? null : new Date(`${fields.endDate}T00:00:00.000Z`) }),
  };
}

function toApiDates<T extends { startDate: Date | null; endDate: Date | null }>(record: T) {
  return {
    ...record,
    startDate: record.startDate?.toISOString().slice(0, 10) ?? null,
    endDate: record.endDate?.toISOString().slice(0, 10) ?? null,
  };
}

async function requireOwnedEducation(userId: string, id: string) {
  const row = await db.orm.public.Education.where({ id, userId }).first();
  if (!row) throw new HttpError(404, 'RESOURCE_NOT_FOUND', 'Education record not found');
  return row;
}

async function requireOwnedExperience(userId: string, id: string) {
  const row = await db.orm.public.Experience.where({ id, userId }).first();
  if (!row) throw new HttpError(404, 'RESOURCE_NOT_FOUND', 'Experience record not found');
  return row;
}

async function requireOwnedProject(userId: string, id: string) {
  const row = await db.orm.public.Project.where({ id, userId }).first();
  if (!row) throw new HttpError(404, 'RESOURCE_NOT_FOUND', 'Project record not found');
  return row;
}

export const listEducation = async (userId: string) => (await db.orm.public.Education.where({ userId }).all()).map(toApiDates);
export const createEducation = async (userId: string, fields: EducationFields) => toApiDates(await db.orm.public.Education.create({ userId, ...toDatabaseDates(fields) }));
export async function updateEducation(userId: string, id: string, fields: Partial<EducationFields>) {
  await requireOwnedEducation(userId, id);
  if (Object.keys(fields).length === 0) return requireOwnedEducation(userId, id);
  const updated = await db.orm.public.Education.where({ id, userId }).update(toDatabaseDates(fields));
  return updated ? toApiDates(updated) : updated;
}
export async function deleteEducation(userId: string, id: string) {
  await requireOwnedEducation(userId, id);
  const deleted = await db.orm.public.Education.where({ id, userId }).delete();
  return deleted ? toApiDates(deleted) : deleted;
}

export const listExperience = async (userId: string) => (await db.orm.public.Experience.where({ userId }).all()).map(toApiDates);
export const createExperience = async (userId: string, fields: ExperienceFields) => toApiDates(await db.orm.public.Experience.create({ userId, ...toDatabaseDates(fields) }));
export async function updateExperience(userId: string, id: string, fields: Partial<ExperienceFields>) {
  await requireOwnedExperience(userId, id);
  if (Object.keys(fields).length === 0) return requireOwnedExperience(userId, id);
  const updated = await db.orm.public.Experience.where({ id, userId }).update(toDatabaseDates(fields));
  return updated ? toApiDates(updated) : updated;
}
export async function deleteExperience(userId: string, id: string) {
  await requireOwnedExperience(userId, id);
  const deleted = await db.orm.public.Experience.where({ id, userId }).delete();
  return deleted ? toApiDates(deleted) : deleted;
}

export const listProjects = async (userId: string) => (await db.orm.public.Project.where({ userId }).all()).map(toApiDates);
export const createProject = async (userId: string, fields: ProjectFields) => toApiDates(await db.orm.public.Project.create({ userId, ...toDatabaseDates(fields) }));
export async function updateProject(userId: string, id: string, fields: Partial<ProjectFields>) {
  await requireOwnedProject(userId, id);
  if (Object.keys(fields).length === 0) return requireOwnedProject(userId, id);
  const updated = await db.orm.public.Project.where({ id, userId }).update(toDatabaseDates(fields));
  return updated ? toApiDates(updated) : updated;
}
export async function deleteProject(userId: string, id: string) {
  await requireOwnedProject(userId, id);
  const deleted = await db.orm.public.Project.where({ id, userId }).delete();
  return deleted ? toApiDates(deleted) : deleted;
}

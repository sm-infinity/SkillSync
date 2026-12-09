import { randomUUID } from 'node:crypto';
import type { Education, UserPreference, UserProfile } from '../../../generated/prisma/client.js';
import { db } from '../../prisma/db.js';
import { HttpError, type JsonObject, dateField, enumField, stringArray, stringField } from '../../lib/http.js';

async function ensureProfile(userId: string, fullName?: string | null) {
  const profile = await db.orm.public.UserProfile.where({ userId }).first();
  if (profile) {
    if (!profile.fullName && fullName) await db.orm.public.UserProfile.where({ userId }).update({ fullName });
    return;
  }
  try {
    await db.orm.public.UserProfile.create({ id: randomUUID(), userId, fullName: fullName || null });
  } catch {
    const raced = await db.orm.public.UserProfile.where({ userId }).first();
    if (!raced) throw new Error('Could not initialize candidate profile');
  }
}

export async function provisionUser(clerkUserId: string, email: string, fullName?: string | null) {
  const existing = await db.orm.public.User.where({ clerkUserId }).first();
  if (existing) {
    let user = existing;
    if (existing.email !== email) {
      await db.orm.public.User.where({ id: existing.id }).update({ email });
      user = { ...existing, email };
    }
    await ensureProfile(existing.id, fullName);
    return user;
  }

  try {
    const user = await db.orm.public.User.create({ clerkUserId, email });
    await ensureProfile(user.id, fullName);
    return user;
  } catch (error) {
    // Two first requests for the same identity can race at the unique constraint.
    const raced = await db.orm.public.User.where({ clerkUserId }).first();
    if (!raced) throw error;
    if (raced.email !== email) await db.orm.public.User.where({ id: raced.id }).update({ email });
    await ensureProfile(raced.id, fullName);
    return { ...raced, email };
  }
}

export async function getProfile(userId: string) {
  const [profile, preference, education, experience, projects] = await Promise.all([
    db.orm.public.UserProfile.where({ userId }).first(),
    db.orm.public.UserPreference.where({ userId }).first(),
    db.orm.public.Education.where({ userId }).all(),
    db.orm.public.Experience.where({ userId }).all(),
    db.orm.public.Project.where({ userId }).all(),
  ]);
  const dateOnly = <T extends { startDate: Date | null; endDate: Date | null }>(record: T) => ({
    ...record,
    startDate: record.startDate?.toISOString().slice(0, 10) ?? null,
    endDate: record.endDate?.toISOString().slice(0, 10) ?? null,
  });
  return { profile, preference, education: education.map(dateOnly), experience: experience.map(dateOnly), projects: projects.map(dateOnly) };
}

const careerStages = ['student', 'recent_graduate', 'working_professional', 'career_switcher'] as const;
const workModes = ['remote', 'hybrid', 'onsite'] as const;
const employmentTypes = ['full_time', 'part_time', 'contract', 'internship', 'temporary'] as const;

function objectField(value: unknown, name: string): JsonObject {
  if (value === undefined) return {};
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new HttpError(400, 'VALIDATION_ERROR', `${name} must be an object`);
  }
  return value as JsonObject;
}

export async function saveOnboarding(userId: string, body: JsonObject, complete: boolean) {
  const profileInput = objectField(body.profile, 'profile');
  const educationInput = objectField(body.education, 'education');
  const preferenceInput = objectField(body.preferences, 'preferences');

  const existingProfile = await db.orm.public.UserProfile.where({ userId }).first();
  const profilePatch: Partial<Pick<UserProfile,
    'fullName' | 'phone' | 'location' | 'headline' | 'biography' | 'portfolioUrl' |
    'githubUrl' | 'linkedinUrl' | 'careerStage' | 'experienceLevel' | 'onboardingCompleted' | 'profileCompletion'>> = {};
  if ('fullName' in profileInput) profilePatch.fullName = stringField(profileInput.fullName, 'profile.fullName', { nullable: true, max: 160 });
  if ('phone' in profileInput) profilePatch.phone = stringField(profileInput.phone, 'profile.phone', { nullable: true, max: 40 });
  if ('location' in profileInput) profilePatch.location = stringField(profileInput.location, 'profile.location', { nullable: true, max: 160 });
  if ('headline' in profileInput) profilePatch.headline = stringField(profileInput.headline, 'profile.headline', { nullable: true, max: 180 });
  if ('biography' in profileInput) profilePatch.biography = stringField(profileInput.biography, 'profile.biography', { nullable: true, max: 5_000 });
  if ('portfolioUrl' in profileInput) profilePatch.portfolioUrl = stringField(profileInput.portfolioUrl, 'profile.portfolioUrl', { nullable: true, max: 2_048 });
  if ('githubUrl' in profileInput) profilePatch.githubUrl = stringField(profileInput.githubUrl, 'profile.githubUrl', { nullable: true, max: 2_048 });
  if ('linkedinUrl' in profileInput) profilePatch.linkedinUrl = stringField(profileInput.linkedinUrl, 'profile.linkedinUrl', { nullable: true, max: 2_048 });
  if ('careerStage' in profileInput) profilePatch.careerStage = enumField(profileInput.careerStage, 'profile.careerStage', careerStages);
  if ('experienceLevel' in profileInput) profilePatch.experienceLevel = stringField(profileInput.experienceLevel, 'profile.experienceLevel', { nullable: true, max: 80 });

  const currentEducation = await db.orm.public.Education.where({ userId }).first();
  let educationPatch: Partial<Pick<Education,
    'institution' | 'degree' | 'fieldOfStudy' | 'location' | 'startDate' | 'endDate' |
    'graduationYear' | 'grade' | 'isCurrent' | 'description'>> | undefined;
  if (Object.keys(educationInput).length > 0) {
    educationPatch = {};
    if ('institution' in educationInput) educationPatch.institution = stringField(educationInput.institution, 'education.institution', { max: 200, optional: true }) ?? '';
    if ('degree' in educationInput) educationPatch.degree = stringField(educationInput.degree, 'education.degree', { nullable: true, max: 120 });
    if ('fieldOfStudy' in educationInput) educationPatch.fieldOfStudy = stringField(educationInput.fieldOfStudy, 'education.fieldOfStudy', { nullable: true, max: 160 });
    if ('location' in educationInput) educationPatch.location = stringField(educationInput.location, 'education.location', { nullable: true, max: 160 });
    if ('startDate' in educationInput) {
      const date = dateField(educationInput.startDate, 'education.startDate');
      educationPatch.startDate = date === null || date === undefined ? date : new Date(`${date}T00:00:00.000Z`);
    }
    if ('endDate' in educationInput) {
      const date = dateField(educationInput.endDate, 'education.endDate');
      educationPatch.endDate = date === null || date === undefined ? date : new Date(`${date}T00:00:00.000Z`);
    }
    if ('graduationYear' in educationInput) {
      const year = educationInput.graduationYear;
      if (year !== null && (typeof year !== 'number' || !Number.isInteger(year) || year < 1900 || year > 2200)) {
        throw new HttpError(400, 'VALIDATION_ERROR', 'education.graduationYear must be a valid year');
      }
      educationPatch.graduationYear = year as number | null;
    }
    if ('grade' in educationInput) educationPatch.grade = stringField(educationInput.grade, 'education.grade', { nullable: true, max: 80 });
    if ('isCurrent' in educationInput) {
      if (typeof educationInput.isCurrent !== 'boolean') throw new HttpError(400, 'VALIDATION_ERROR', 'education.isCurrent must be a boolean');
      educationPatch.isCurrent = educationInput.isCurrent;
    }
    if ('description' in educationInput) educationPatch.description = stringField(educationInput.description, 'education.description', { nullable: true, max: 2_000 });
  }

  const currentPreference = await db.orm.public.UserPreference.where({ userId }).first();
  const preferencePatch: Partial<Pick<UserPreference,
    'preferredRoles' | 'preferredCountries' | 'preferredCities' | 'preferredWorkModes' |
    'preferredEmployment' | 'interestedSkills' | 'searchRegion'>> = {};
  if ('preferredRoles' in preferenceInput) preferencePatch.preferredRoles = stringArray(preferenceInput.preferredRoles, 'preferences.preferredRoles', 5, 120);
  if ('preferredCountries' in preferenceInput) preferencePatch.preferredCountries = stringArray(preferenceInput.preferredCountries, 'preferences.preferredCountries', 30, 120);
  if ('preferredCities' in preferenceInput) preferencePatch.preferredCities = stringArray(preferenceInput.preferredCities, 'preferences.preferredCities', 30, 120);
  if ('interestedSkills' in preferenceInput) preferencePatch.interestedSkills = stringArray(preferenceInput.interestedSkills, 'preferences.interestedSkills', 100, 120);
  if ('preferredWorkModes' in preferenceInput) {
    preferencePatch.preferredWorkModes = stringArray(preferenceInput.preferredWorkModes, 'preferences.preferredWorkModes', 3, 20)
      .map((value) => enumField(value, 'preferences.preferredWorkModes', workModes));
  }
  if ('preferredEmployment' in preferenceInput) {
    preferencePatch.preferredEmployment = stringArray(preferenceInput.preferredEmployment, 'preferences.preferredEmployment', 5, 30)
      .map((value) => enumField(value, 'preferences.preferredEmployment', employmentTypes));
  }
  if ('searchRegion' in preferenceInput) preferencePatch.searchRegion = stringField(preferenceInput.searchRegion, 'preferences.searchRegion', { nullable: true, max: 80 });

  const scoreFields = ['fullName', 'careerStage', 'experienceLevel'] as const;
  const nextProfile = { ...(existingProfile ?? {}), ...profilePatch };
  const completion = Math.round((scoreFields.filter((field) => Boolean(nextProfile[field])).length / scoreFields.length) * 100);
  profilePatch.profileCompletion = completion;
  if (complete) profilePatch.onboardingCompleted = true;

  await db.transaction(async (tx) => {
    if (existingProfile) {
      await tx.orm.public.UserProfile.where({ userId }).update(profilePatch);
    } else {
      await tx.orm.public.UserProfile.create({ id: randomUUID(), userId, ...profilePatch });
    }

    if (educationPatch) {
      const institution = educationPatch.institution ?? currentEducation?.institution;
      if (!institution) throw new HttpError(400, 'VALIDATION_ERROR', 'education.institution is required');
      if (currentEducation) {
        await tx.orm.public.Education.where({ id: currentEducation.id, userId }).update(educationPatch);
      } else {
        await tx.orm.public.Education.create({ id: randomUUID(), userId, institution, ...educationPatch });
      }
    }

    if (currentPreference) {
      if (Object.keys(preferencePatch).length > 0) await tx.orm.public.UserPreference.where({ userId }).update(preferencePatch);
    } else if (Object.keys(preferencePatch).length > 0) {
      await tx.orm.public.UserPreference.create({ id: randomUUID(), userId, ...preferencePatch });
    }
  });

  return getProfile(userId);
}

export async function updateProfile(userId: string, body: JsonObject) {
  const input = body.profile === undefined ? body : objectField(body.profile, 'profile');
  return saveOnboarding(userId, { profile: input }, false);
}

export function getProfileCompletion(profile: Pick<UserProfile, 'fullName' | 'careerStage' | 'experienceLevel' | 'onboardingCompleted'> | null) {
  const required = ['fullName', 'careerStage', 'experienceLevel'] as const;
  const completed = profile ? required.filter((field) => Boolean(profile[field])).length : 0;
  return { completed, total: required.length, percentage: Math.round((completed / required.length) * 100), onboardingCompleted: profile?.onboardingCompleted ?? false };
}

import { randomUUID } from 'node:crypto';
import type { UserSkill } from '../../../generated/prisma/client.js';
import { db } from '../../prisma/db.js';
import { HttpError } from '../../lib/http.js';
import { roleTitleMatches } from './role-matching.js';

type Proficiency = UserSkill['proficiency'];
type DeclaredSkillInput = { skillId: string; proficiency?: Proficiency; yearsExperience?: number | null };

export async function searchSkills(query = '') {
  const [skills, aliases] = await Promise.all([
    db.orm.public.Skill.all(),
    query.trim() ? db.orm.public.SkillAlias.all() : Promise.resolve([]),
  ]);
  const normalized = query.normalize('NFKC').trim().toLocaleLowerCase();
  const aliasSkillIds = new Set(aliases
    .filter((alias) => `${alias.alias} ${alias.normalized}`.toLocaleLowerCase().includes(normalized))
    .map((alias) => alias.skillId));
  const matches = normalized
    ? skills.filter((skill) => aliasSkillIds.has(skill.id) || `${skill.name} ${skill.normalized}`.toLocaleLowerCase().includes(normalized))
    : skills;
  return matches.sort((a, b) => a.name.localeCompare(b.name)).slice(0, 100);
}

export async function listCandidateSkills(userId: string) {
  const userSkills = await db.orm.public.UserSkill.where({ userId }).all();
  return Promise.all(userSkills.map(async (userSkill) => ({
    ...userSkill,
    skill: await db.orm.public.Skill.where({ id: userSkill.skillId }).first(),
  })));
}

export async function listSkillAssessments(userId: string) {
  const assessments = await db.orm.public.SkillAssessment.where({ userId }).all();
  assessments.sort((left, right) => right.assessedAt.getTime() - left.assessedAt.getTime());
  return Promise.all(assessments.map(async (assessment) => ({
    ...assessment,
    skill: assessment.skillId ? await db.orm.public.Skill.where({ id: assessment.skillId }).first() : null,
  })));
}

export async function createSkillAssessment(userId: string, fields: {
  skillId: string;
  score?: number | null;
  proficiency?: string | null;
  evidence?: string | null;
}) {
  const skill = await db.orm.public.Skill.where({ id: fields.skillId }).first();
  if (!skill) throw new HttpError(400, 'UNKNOWN_SKILL', 'The selected skill is no longer available');
  const assessment = await db.orm.public.SkillAssessment.create({
    id: randomUUID(), userId, skillId: fields.skillId, score: fields.score ?? null,
    proficiency: fields.proficiency ?? null, evidence: fields.evidence ?? null,
    source: 'candidate_self_assessment',
  });
  return { ...assessment, skill };
}

export async function replaceDeclaredSkills(userId: string, requested: DeclaredSkillInput[]) {
  const ids = [...new Set(requested.map(({ skillId }) => skillId))];
  if (ids.length !== requested.length) throw new HttpError(400, 'DUPLICATE_SKILL', 'Each skill can only be selected once');
  const known = await Promise.all(ids.map((id) => db.orm.public.Skill.where({ id }).first()));
  if (known.some((skill) => !skill)) throw new HttpError(400, 'UNKNOWN_SKILL', 'One or more selected skills are no longer available');

  await db.transaction(async (tx) => {
    const existing = await tx.orm.public.UserSkill.where({ userId, source: 'declared' }).all();
    const keep = new Set(ids);
    for (const entry of existing) {
      if (!keep.has(entry.skillId)) await tx.orm.public.UserSkill.where({ id: entry.id, userId }).delete();
    }
    for (const entry of requested) {
      const current = existing.find((item) => item.skillId === entry.skillId);
      const fields = {
        proficiency: entry.proficiency ?? null,
        yearsExperience: entry.yearsExperience ?? null,
      };
      if (current) await tx.orm.public.UserSkill.where({ id: current.id, userId }).update(fields);
      else await tx.orm.public.UserSkill.create({ id: randomUUID(), userId, skillId: entry.skillId, source: 'declared', ...fields });
    }
  });
  return listCandidateSkills(userId);
}

export async function getSkillGaps(userId: string, targetRole?: string) {
  const role = targetRole?.trim();
  if (!role) throw new HttpError(400, 'TARGET_ROLE_REQUIRED', 'Enter a target role to compare skill requirements');
  const [jobs, userSkills, catalogue, aliases, assessments] = await Promise.all([
    db.orm.public.Job.where({ status: 'active' }).all(),
    db.orm.public.UserSkill.where({ userId }).all(),
    db.orm.public.Skill.all(),
    db.orm.public.SkillAlias.all(),
    db.orm.public.SkillAssessment.where({ userId }).all(),
  ]);
  const matchingJobs = jobs.filter((job) => roleTitleMatches(role, job.title))
    .filter((job) => (!job.expiresAt || job.expiresAt.getTime() > Date.now())
      && Boolean(job.lastVerifiedAt) && job.lastVerifiedAt!.getTime() > Date.now() - 7 * 24 * 60 * 60 * 1_000)
    .slice(0, 20);
  const ownedSkillIds = new Set(userSkills.map((item) => item.skillId));
  const assessedSkillIds = new Set(assessments.flatMap((item) => item.skillId ? [item.skillId] : []));
  const sources = await Promise.all(matchingJobs.map(async (job) => {
    const requirements = await db.orm.public.JobSkill.where({ jobId: job.id }).all();
    const structured = await Promise.all(requirements.map(async (requirement) => ({
      skill: await db.orm.public.Skill.where({ id: requirement.skillId }).first(),
      importance: requirement.importance,
      source: 'structured' as const,
    })));
    const mentioned = structured.length ? [] : (() => {
      const description = ` ${job.description.normalize('NFKC').toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim().replace(/\s+/g, ' ')} `;
      const mentionedSkillIds = new Set<string>();
      for (const alias of aliases) {
        const phrase = (alias.normalized || alias.alias).normalize('NFKC').toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim().replace(/\s+/g, ' ');
        if (phrase.length > 2 && description.includes(` ${phrase} `)) mentionedSkillIds.add(alias.skillId);
      }
      return catalogue.filter((skill) => {
        const phrase = (skill.normalized || skill.name).normalize('NFKC').toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim().replace(/\s+/g, ' ');
        return mentionedSkillIds.has(skill.id) || (phrase.length > 2 && description.includes(` ${phrase} `));
      }).map((skill) => ({ skill, importance: null, source: 'mentioned' as const }));
    })();
    const evidence = structured.length ? structured : mentioned;
    return {
      jobId: job.id,
      title: job.title,
      skills: evidence.filter((item) => item.skill).map((item) => ({
        id: item.skill!.id, name: item.skill!.name, importance: item.importance,
        matched: ownedSkillIds.has(item.skill!.id) || assessedSkillIds.has(item.skill!.id),
        selfAssessed: assessedSkillIds.has(item.skill!.id), source: item.source,
      })),
    };
  }));
  const unique = new Map<string, { id: string; name: string; importance: number | null; matched: boolean; selfAssessed: boolean; jobs: number; source: 'structured' | 'mentioned' }>();
  for (const job of sources) for (const skill of job.skills) {
    const current = unique.get(skill.id);
    if (current) {
      current.jobs += 1;
      current.selfAssessed ||= skill.selfAssessed;
      if (skill.source === 'structured') current.source = 'structured';
    } else unique.set(skill.id, { ...skill, jobs: 1 });
  }
  const requirements = [...unique.values()].sort((a, b) => Number(b.matched) - Number(a.matched) || b.jobs - a.jobs || a.name.localeCompare(b.name));
  const matchedCount = requirements.filter((item) => item.matched).length;
  return {
    targetRole: role,
    sourceJobCount: sources.length,
    requirements,
    matchedCount,
    missingCount: requirements.length - matchedCount,
    coveragePercent: requirements.length ? Math.round((matchedCount / requirements.length) * 100) : null,
    message: sources.length === 0
      ? 'No active verified job listings match this role yet.'
      : requirements.length === 0
        ? 'No catalogue skills were found in the matching listings yet.'
        : null,
  };
}

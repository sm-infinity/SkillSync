import { randomUUID } from 'node:crypto';
import { db } from '../../prisma/db.js';
import { getActiveJob, listActiveJobs } from './service.js';

const algorithmVersion = 'company-relevance-v1';
const normalize = (value: string) => value.normalize('NFKC').toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim().replace(/\s+/g, ' ');
const hasPhrase = (text: string, phrase: string) => {
  const haystack = ` ${normalize(text)} `;
  const needle = ` ${normalize(phrase)} `;
  return needle.length > 2 && haystack.includes(needle);
};

type Job = Awaited<ReturnType<typeof listActiveJobs>>[number];
type CandidateSignals = {
  roles: string[];
  skills: string[];
  locations: string[];
  workModes: string[];
  employmentTypes: string[];
  experienceTitles: string[];
};

function roleSimilarity(jobTitle: string, roles: string[]) {
  const jobWords = new Set(normalize(jobTitle).split(' ').filter((word) => word.length > 2));
  const roleScores = roles.map((role) => {
    const roleText = normalize(role);
    if (!roleText) return 0;
    if (normalize(jobTitle).includes(roleText) || roleText.includes(normalize(jobTitle))) return 1;
    const roleWords = roleText.split(' ').filter((word) => word.length > 2);
    if (!roleWords.length) return 0;
    return roleWords.filter((word) => jobWords.has(word)).length / roleWords.length;
  });
  return roleScores.length ? Math.max(...roleScores) : null;
}

async function candidateSignals(userId: string): Promise<CandidateSignals> {
  const [profile, preference, skills, experiences, interviews, resumes] = await Promise.all([
    db.orm.public.UserProfile.where({ userId }).first(),
    db.orm.public.UserPreference.where({ userId }).first(),
    db.orm.public.UserSkill.where({ userId }).all(),
    db.orm.public.Experience.where({ userId }).all(),
    db.orm.public.InterviewSession.where({ userId, status: 'completed' }).all(),
    db.orm.public.Resume.where({ userId, status: 'ready', deletedAt: null }).all(),
  ]);
  const userSkillIds = new Set(skills.filter((skill) => skill.source === 'declared' || skill.isVerified).map((skill) => skill.skillId));
  const resumeSkills = await Promise.all(resumes.flatMap((resume) => resume.currentVersionId ? [
    db.orm.public.ResumeSkill.where({ versionId: resume.currentVersionId }).all(),
  ] : []));
  for (const resumeSkillSet of resumeSkills) for (const resumeSkill of resumeSkillSet) userSkillIds.add(resumeSkill.skillId);
  const skillRows = await Promise.all([...userSkillIds].map((id) => db.orm.public.Skill.select('name').where({ id }).first()));
  const interviewConfigurations = await Promise.all(interviews.map((interview) => db.orm.public.InterviewConfiguration.where({ sessionId: interview.id }).first()));
  const focusAreas = interviewConfigurations.flatMap((configuration) => configuration?.focusAreas ?? []);
  const roles = [...new Set([
    ...(preference?.preferredRoles ?? []),
    ...interviews.map((interview) => interview.targetRole),
    ...experiences.map((experience) => experience.title),
    ...(profile?.headline ? [profile.headline] : []),
  ].map((role) => role.trim()).filter(Boolean))];
  const workModes = (preference?.preferredWorkModes ?? []).map((mode) => mode.toLocaleLowerCase());
  return {
    roles,
    skills: [...new Set([
      ...skillRows.flatMap((skill) => skill ? [skill.name] : []),
      ...focusAreas,
      ...(preference?.interestedSkills ?? []),
    ].map((skill) => skill.trim()).filter(Boolean))],
    locations: [...new Set([...(preference?.preferredCities ?? []), ...(preference?.preferredCountries ?? [])])],
    workModes,
    employmentTypes: (preference?.preferredEmployment ?? []).map((type) => type.toLocaleLowerCase()),
    experienceTitles: experiences.map((experience) => experience.title),
  };
}

function scoreJob(job: Job, signals: CandidateSignals) {
  const matchedSkills = signals.skills.filter((skill) => skill.length > 2 && hasPhrase(job.description, skill));
  const jobText = `${job.title} ${job.description} ${job.location ?? ''} ${job.country ?? ''}`;
  const roleFit = roleSimilarity(job.title, signals.roles);
  const skillFit = signals.skills.length ? matchedSkills.length / signals.skills.length : null;
  const locationFit = signals.locations.length ? Number(signals.locations.some((location) => hasPhrase(`${job.location ?? ''} ${job.country ?? ''}`, location))) : null;
  const workModeFit = signals.workModes.length ? Number(signals.workModes.includes(job.arrangement)) : null;
  const employmentFit = signals.employmentTypes.length ? Number(Boolean(job.employmentType && signals.employmentTypes.includes(job.employmentType))) : null;
  const components = [
    { key: 'role', value: roleFit, weight: 0.45 },
    { key: 'skillsMentioned', value: skillFit, weight: 0.35 },
    { key: 'location', value: locationFit, weight: 0.10 },
    { key: 'workMode', value: workModeFit, weight: 0.05 },
    { key: 'employmentType', value: employmentFit, weight: 0.05 },
  ].filter((item): item is { key: string; value: number; weight: number } => item.value !== null);
  const totalWeight = components.reduce((total, item) => total + item.weight, 0);
  const score = totalWeight ? Math.round(100 * components.reduce((total, item) => total + item.value * item.weight, 0) / totalWeight) : 0;
  const reasons: string[] = [];
  if (roleFit !== null && roleFit > 0) reasons.push(`Role title aligns with ${signals.roles.find((role) => roleSimilarity(job.title, [role]) === roleFit) ?? 'your career targets'}`);
  if (matchedSkills.length) reasons.push(`Listing mentions ${matchedSkills.slice(0, 5).join(', ')}`);
  if (locationFit === 1) reasons.push('Matches a preferred location');
  if (workModeFit === 1) reasons.push('Matches a preferred work arrangement');
  if (employmentFit === 1) reasons.push('Matches a preferred employment type');
  if (!reasons.length && signals.experienceTitles.some((title) => hasPhrase(jobText, title))) reasons.push('Listing references your experience area');
  return {
    score,
    matchedSkills,
    roleFit,
    skillFit,
    locationFit,
    workModeFit,
    employmentFit,
    reasons,
    evidence: [
      ...(roleFit !== null && roleFit > 0 ? [`Candidate role signal: ${signals.roles.find((role) => roleSimilarity(job.title, [role]) === roleFit) ?? ''}`] : []),
      ...matchedSkills.map((skill) => `The listing text mentions candidate skill/focus area: ${skill}`),
      ...(locationFit === 1 ? ['Job location matches a saved preferred city or country'] : []),
      ...(workModeFit === 1 ? ['Work arrangement matches a saved preference'] : []),
      ...(employmentFit === 1 ? ['Employment type matches a saved preference'] : []),
    ],
  };
}

async function persistMatch(userId: string, job: Job, scored: ReturnType<typeof scoreJob>) {
  const current = await db.orm.public.JobMatch.where({ userId, jobId: job.id, algorithmVersion }).first();
  const componentScores = {
    roleFit: scored.roleFit,
    candidateSkillMentionCoverage: scored.skillFit,
    locationFit: scored.locationFit,
    workModeFit: scored.workModeFit,
    employmentTypeFit: scored.employmentFit,
    weights: { roleFit: 0.45, candidateSkillMentionCoverage: 0.35, locationFit: 0.10, workModeFit: 0.05, employmentTypeFit: 0.05 },
    algorithmVersion,
  };
  const match = current
    ? await db.orm.public.JobMatch.where({ id: current.id, userId }).update({ totalScore: scored.score, componentScores, computedAt: new Date() })
    : await db.orm.public.JobMatch.create({ id: randomUUID(), userId, jobId: job.id, algorithmVersion, totalScore: scored.score, componentScores });
  if (!match) return;
  const explanation = await db.orm.public.MatchExplanation.where({ matchId: match.id }).first();
  const fields = {
    matchedSkills: scored.matchedSkills,
    missingSkills: [],
    experienceFit: scored.roleFit,
    locationFit: scored.locationFit,
    explanation: scored.reasons.join('. ') || 'No strong profile overlap was found for this listing.',
    evidence: scored.evidence,
  };
  if (explanation) await db.orm.public.MatchExplanation.where({ id: explanation.id }).update(fields);
  else await db.orm.public.MatchExplanation.create({ id: randomUUID(), matchId: match.id, ...fields });
}

export async function recommendCompanies(userId: string) {
  const [jobs, signals] = await Promise.all([listActiveJobs({}, 10_000), candidateSignals(userId)]);
  const hasSignals = signals.roles.length + signals.skills.length + signals.locations.length + signals.workModes.length + signals.employmentTypes.length > 0;
  if (!jobs.length) return { algorithmVersion, companies: [], message: 'No recently verified job listings are available yet.' };
  if (!hasSignals) return { algorithmVersion, companies: [], message: 'Add target roles, preferred locations, or confirmed resume skills to get company recommendations.' };

  const grouped = new Map<string, { companyName: string; jobs: Array<{ job: Job; scored: ReturnType<typeof scoreJob> }> }>();
  for (const job of jobs) {
    if (!job.companyId || !job.companyName) continue;
    const scored = scoreJob(job, signals);
    if (!scored.score) continue;
    const group = grouped.get(job.companyId) ?? { companyName: job.companyName, jobs: [] };
    group.jobs.push({ job, scored });
    grouped.set(job.companyId, group);
  }
  const companies = [...grouped.entries()].map(([companyId, group]) => {
    const topJobs = group.jobs.sort((left, right) => right.scored.score - left.scored.score).slice(0, 3);
    const allReasons = [...new Set(topJobs.flatMap(({ scored }) => scored.reasons))].slice(0, 5);
    return {
      companyId,
      companyName: group.companyName,
      relevanceScore: Math.round(topJobs.reduce((sum, item) => sum + item.scored.score, 0) / topJobs.length),
      relevantJobCount: group.jobs.length,
      matchedSkills: [...new Set(topJobs.flatMap(({ scored }) => scored.matchedSkills))].slice(0, 8),
      reasons: allReasons,
      jobs: topJobs.map(({ job, scored }) => ({ id: job.id, title: job.title, location: job.location, score: scored.score, matchedSkills: scored.matchedSkills, reasons: scored.reasons, applicationUrl: job.applicationUrl })),
    };
  }).sort((left, right) => right.relevanceScore - left.relevanceScore || left.companyName.localeCompare(right.companyName));
  return {
    algorithmVersion,
    companies,
    message: companies.length ? null : 'No available company listings overlap with the candidate profile signals yet.',
  };
}

export async function getCandidateJobMatch(userId: string, jobId: string) {
  const [job, signals] = await Promise.all([
    getActiveJob(jobId),
    candidateSignals(userId),
  ]);
  const scored = scoreJob(job, signals);
  if (!signals.roles.length && !signals.skills.length && !signals.locations.length && !signals.workModes.length && !signals.employmentTypes.length) {
    return { algorithmVersion, score: null, reasons: [], matchedSkills: [], message: 'Add target roles, preferences, or confirmed resume skills to calculate a match.' };
  }
  await persistMatch(userId, job, scored);
  return {
    algorithmVersion,
    score: scored.score,
    reasons: scored.reasons,
    matchedSkills: scored.matchedSkills,
    missingSkills: [],
    components: {
      roleFit: scored.roleFit,
      candidateSkillMentionCoverage: scored.skillFit,
      locationFit: scored.locationFit,
      workModeFit: scored.workModeFit,
      employmentTypeFit: scored.employmentFit,
    },
    message: scored.reasons.length ? null : 'This listing has no strong overlap with the current profile signals.',
  };
}

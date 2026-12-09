export function isEntryLevelJob(job: { title: string; seniority: string | null; minExperience: number | null }): boolean {
  if (/\b(?:senior|lead|principal|staff|manager|director)\b/i.test(job.seniority ?? '')) return false;
  const entryLevelLabel = /\b(?:entry(?:[-\s]?level)?|junior|graduate|intern(?:ship)?)\b/i;
  if (entryLevelLabel.test(job.seniority ?? '') || entryLevelLabel.test(job.title)) return true;
  return !job.seniority && job.minExperience !== null && job.minExperience <= 1;
}

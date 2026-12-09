export function normalizeRoleTitle(value: string): string {
  return value.normalize('NFKC').toLocaleLowerCase()
    .replace(/front[\s-]?end/g, 'frontend').replace(/back[\s-]?end/g, 'backend')
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim().replace(/\s+/g, ' ');
}

export function roleTitleMatches(targetRole: string, jobTitle: string): boolean {
  const normalizedRole = normalizeRoleTitle(targetRole);
  const normalizedTitle = normalizeRoleTitle(jobTitle);
  const paddedTitle = ` ${normalizedTitle} `;
  const genericTerms = new Set(['engineer', 'developer', 'senior', 'junior', 'lead']);
  const roleTerms = normalizedRole.split(' ').filter((term) => term.length > 2 && !genericTerms.has(term));
  return paddedTitle.includes(` ${normalizedRole} `)
    || (roleTerms.length > 0 && roleTerms.every((term) => paddedTitle.includes(` ${term} `)));
}

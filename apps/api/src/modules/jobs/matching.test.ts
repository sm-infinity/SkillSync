import { describe, expect, test } from 'bun:test';
import { scoreCandidateJob, type CandidateSignals } from './matching.js';

const baseSignals: CandidateSignals = {
  roles: ['Frontend Engineer'],
  skills: ['TypeScript', 'React', 'Accessibility'],
  skillIds: ['typescript', 'react'],
  locations: [],
  workModes: [],
  employmentTypes: [],
  experienceTitles: [],
};
const job = {
  title: 'Senior Front-End Developer',
  description: 'Build accessible React interfaces with TypeScript and accessibility standards.',
  location: null,
  country: null,
  arrangement: 'unknown',
  employmentType: null,
};

describe('explainable candidate job matching', () => {
  test('scores required and preferred skills from structured listing data', () => {
    const scored = scoreCandidateJob(job, baseSignals, [
      { skillId: 'typescript', name: 'TypeScript', isRequired: true, importance: 1 },
      { skillId: 'react', name: 'React', isRequired: true, importance: 0.8 },
      { skillId: 'accessibility', name: 'Accessibility', isRequired: false, importance: 0.4 },
    ]);

    expect(scored.skillSource).toBe('structured_requirements');
    expect(scored.roleFit).toBe(1);
    expect(scored.skillFit).toBe(0.8);
    expect(scored.matchedSkills).toEqual(['TypeScript', 'React']);
    expect(scored.missingSkills).toEqual([]);
    expect(scored.reasons).toContain('Matches 2 of 2 required structured skills');
    expect(scored.reasons).toContain('Matches 0 of 1 preferred structured skills');
  });

  test('reports unmatched required skills and sorts them by importance', () => {
    const scored = scoreCandidateJob(job, baseSignals, [
      { skillId: 'sql', name: 'SQL', isRequired: true, importance: 0.5 },
      { skillId: 'kubernetes', name: 'Kubernetes', isRequired: true, importance: 0.9 },
    ]);

    expect(scored.missingSkills).toEqual(['Kubernetes', 'SQL']);
    expect(scored.skillFit).toBe(0);
  });

  test('uses description mentions only when structured requirements are absent', () => {
    const scored = scoreCandidateJob(job, baseSignals);

    expect(scored.skillSource).toBe('description_mentions');
    expect(scored.matchedSkills).toEqual(['TypeScript', 'React', 'Accessibility']);
    expect(scored.missingSkills).toEqual([]);
    expect(scored.reasons).toContain('Listing mentions profile skills: TypeScript, React, Accessibility');
  });

  test('does not award role fit to an unrelated role family', () => {
    const scored = scoreCandidateJob(job, { ...baseSignals, roles: ['Software Engineer'] });
    expect(scored.roleFit).toBe(0);
  });
});

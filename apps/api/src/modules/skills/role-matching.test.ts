import { describe, expect, test } from 'bun:test';
import { normalizeRoleTitle, roleTitleMatches } from './role-matching.js';

describe('job title matching', () => {
  test('normalizes punctuation and front-end spelling', () => {
    expect(normalizeRoleTitle('Senior Front-End Developer')).toBe('senior frontend developer');
  });

  test('matches a frontend role across seniority and title synonyms', () => {
    expect(roleTitleMatches('Frontend Engineer', 'Senior Front-End Developer')).toBe(true);
  });

  test('does not match unrelated role families', () => {
    expect(roleTitleMatches('Frontend Engineer', 'Senior Data Engineer')).toBe(false);
  });

  test('does not broaden generic engineer targets to every engineering role', () => {
    expect(roleTitleMatches('Software Engineer', 'Senior Front-End Developer')).toBe(false);
  });
});

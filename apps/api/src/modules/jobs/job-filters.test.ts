import { describe, expect, it } from 'bun:test';
import { isEntryLevelJob } from './job-filters.js';

describe('entry-level job filtering', () => {
  it('accepts explicit entry, junior, graduate and intern labels', () => {
    for (const seniority of ['Entry level', 'Junior Engineer', 'Recent graduate', 'Internship']) {
      expect(isEntryLevelJob({ title: 'Engineer', seniority, minExperience: null })).toBe(true);
    }
    expect(isEntryLevelJob({ title: 'Graduate Software Developer', seniority: null, minExperience: null })).toBe(true);
    expect(isEntryLevelJob({ title: 'Software Engineer Internship', seniority: null, minExperience: null })).toBe(true);
  });

  it('uses at most one year of experience only when seniority is not provided', () => {
    expect(isEntryLevelJob({ title: 'Software Engineer', seniority: null, minExperience: 0 })).toBe(true);
    expect(isEntryLevelJob({ title: 'Software Engineer', seniority: null, minExperience: 1 })).toBe(true);
    expect(isEntryLevelJob({ title: 'Software Engineer', seniority: null, minExperience: 2 })).toBe(false);
    expect(isEntryLevelJob({ title: 'Software Engineer', seniority: null, minExperience: null })).toBe(false);
  });

  it('does not let contradictory experience data override an explicit senior label', () => {
    expect(isEntryLevelJob({ title: 'Software Engineer', seniority: 'Senior', minExperience: 0 })).toBe(false);
    expect(isEntryLevelJob({ title: 'Junior Engineer', seniority: 'Senior', minExperience: 0 })).toBe(false);
    expect(isEntryLevelJob({ title: 'Software Engineer', seniority: 'Postgraduate', minExperience: null })).toBe(false);
  });
});

import { describe, expect, it } from 'bun:test';
import { mapSpokenAnswersToQuestions } from './voice-answers.js';

const questions = [
  { sequence: 1, prompt: 'Tell me about a difficult project and how you solved the problem.' },
  { sequence: 2, prompt: 'How do you prioritize work when several deadlines are approaching?' },
];

describe('mapSpokenAnswersToQuestions', () => {
  it('groups candidate replies and follow-ups under each prepared question', () => {
    const result = mapSpokenAnswersToQuestions(questions, [
      { sequence: 1_000, speaker: 'interviewer', content: 'Tell me about a difficult project and how you solved the problem.' },
      { sequence: 1_001, speaker: 'candidate', content: 'I led a migration with a tight deadline.' },
      { sequence: 1_002, speaker: 'interviewer', content: 'What obstacle made the migration difficult?' },
      { sequence: 1_003, speaker: 'candidate', content: 'The old service had undocumented dependencies.' },
      { sequence: 1_004, speaker: 'interviewer', content: 'How do you prioritize work when several deadlines are approaching?' },
      { sequence: 1_005, speaker: 'candidate', content: 'I compare impact, urgency, and dependencies.' },
    ], true);

    expect(result.get(1)).toEqual([
      'I led a migration with a tight deadline.',
      'The old service had undocumented dependencies.',
    ]);
    expect(result.get(2)).toEqual(['I compare impact, urgency, and dependencies.']);
  });

  it('does not use transcript content without consent', () => {
    const result = mapSpokenAnswersToQuestions(questions, [
      { sequence: 1_000, speaker: 'candidate', content: 'Private spoken answer' },
    ], false);

    expect(result.size).toBe(0);
  });

  it('ignores interviewer greetings and non-candidate transcript entries', () => {
    const result = mapSpokenAnswersToQuestions(questions, [
      { sequence: 1_000, speaker: 'interviewer', content: 'Welcome, we will begin now.' },
      { sequence: 1_001, speaker: 'system', content: 'Internal realtime event.' },
      { sequence: 1_002, speaker: 'candidate', content: 'My answer has leading and trailing spaces. ' },
    ], true);

    expect(result.get(1)).toEqual(['My answer has leading and trailing spaces.']);
    expect(result.has(2)).toBe(false);
  });

  it('orders transcript entries by sequence before assigning answers', () => {
    const result = mapSpokenAnswersToQuestions(questions, [
      { sequence: 1_003, speaker: 'candidate', content: 'Second answer.' },
      { sequence: 1_002, speaker: 'interviewer', content: questions[1]!.prompt },
      { sequence: 1_001, speaker: 'candidate', content: 'First answer.' },
      { sequence: 1_000, speaker: 'interviewer', content: questions[0]!.prompt },
    ], true);

    expect(result.get(1)).toEqual(['First answer.']);
    expect(result.get(2)).toEqual(['Second answer.']);
  });
});

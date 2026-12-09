export type VoiceTranscriptEntry = {
  sequence: number;
  speaker: string;
  content: string;
};

export type PreparedInterviewQuestion = {
  sequence: number;
  prompt: string;
};

function normalizeWords(text: string): string[] {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().split(/\s+/).filter((word) => word.length > 2);
}

/**
 * Assign candidate utterances to the prepared prompt currently being discussed.
 * Assistant follow-ups stay with the current prompt; a later prepared prompt
 * advances the cursor when its words overlap the assistant's transcript.
 */
export function mapSpokenAnswersToQuestions(
  questions: PreparedInterviewQuestion[],
  transcript: VoiceTranscriptEntry[],
  consented: boolean,
): Map<number, string[]> {
  const answers = new Map<number, string[]>();
  if (!consented || questions.length === 0) return answers;

  const orderedQuestions = [...questions].sort((a, b) => a.sequence - b.sequence);
  const orderedTranscript = [...transcript].sort((a, b) => a.sequence - b.sequence);
  let currentQuestionIndex = -1;

  for (const entry of orderedTranscript) {
    if (entry.speaker === 'interviewer') {
      const nextQuestion = orderedQuestions[currentQuestionIndex + 1];
      if (nextQuestion) {
        const expectedWords = normalizeWords(nextQuestion.prompt);
        const spokenWords = new Set(normalizeWords(entry.content));
        const overlap = expectedWords.length
          ? expectedWords.filter((word) => spokenWords.has(word)).length / expectedWords.length
          : 0;
        if (overlap >= 0.4) currentQuestionIndex += 1;
      }
      continue;
    }

    if (entry.speaker !== 'candidate' || !entry.content.trim()) continue;
    const question = orderedQuestions[Math.max(0, currentQuestionIndex)];
    if (!question) continue;
    const existing = answers.get(question.sequence) ?? [];
    existing.push(entry.content.trim());
    answers.set(question.sequence, existing);
  }

  return answers;
}

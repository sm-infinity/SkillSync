import { z } from 'zod';
import { HttpError } from '../../lib/http.js';
import { generateStructured } from './gateway/llm-gateway.js';

const questionsSchema = z.object({
  questions: z.array(z.object({
    prompt: z.string().trim().min(10).max(1_000),
    category: z.string().trim().min(1).max(80),
    competency: z.string().trim().min(1).max(120),
  }).strict()).min(3).max(12),
}).strict();

const reportSchema = z.object({
  summary: z.string().trim().min(1).max(2_000),
  overallScore: z.number().min(0).max(100),
  strengths: z.array(z.string().trim().min(1).max(300)).max(8),
  improvements: z.array(z.string().trim().min(1).max(300)).max(8),
  dimensions: z.array(z.object({
    name: z.string().trim().min(1).max(80),
    score: z.number().min(0).max(100),
    rationale: z.string().trim().min(1).max(800),
    evidence: z.array(z.string().trim().min(1).max(300)).max(5),
  }).strict()).min(2).max(6),
}).strict();

type CandidateContext = { role: string; type: string; difficulty: string; focusAreas: string[]; experienceLevel: string | null; skills: string[] };
async function structuredRequest<T>(feature: 'interview_questions' | 'interview_evaluation', prompt: string, jsonSchema: Record<string, unknown>, schema: z.ZodType<T>): Promise<{ data: T; provider: string; model: string; inputTokens: number | null; outputTokens: number | null; costMicros: bigint | null; latencyMs: number }> {
  const response = await generateStructured({ feature, prompt, jsonSchema, temperature: feature === 'interview_questions' ? 0.35 : 0.15, timeoutMs: 30_000 });
  let parsed: unknown;
  try { parsed = JSON.parse(response.text); }
  catch { throw new HttpError(502, 'AI_INVALID_RESPONSE', 'The AI provider returned an invalid interview response'); }
  const validated = schema.safeParse(parsed);
  if (!validated.success) throw new HttpError(502, 'AI_INVALID_RESPONSE', 'The AI provider returned an invalid interview response');
  return { ...response, data: validated.data };
}

export async function generateInterviewQuestions(context: CandidateContext, count: number) {
  const prompt = [
    'Create an interview question set for a career practice session.',
    'Use only the candidate context below. Do not claim the candidate has experience or skills that are not listed.',
    'Questions should be clear, realistic, non-discriminatory, and appropriate for the stated difficulty.',
    `Return exactly ${count} varied questions. Do not include answers, hints, URLs, or personal data.`,
    '',
    `Target role: ${context.role}`,
    `Interview type: ${context.type}`,
    `Difficulty: ${context.difficulty}`,
    `Focus areas: ${context.focusAreas.join(', ') || 'general role readiness'}`,
    `Experience level: ${context.experienceLevel ?? 'not specified'}`,
    `Declared skills: ${context.skills.join(', ') || 'not specified'}`,
  ].join('\n');
  const schema = {
    type: 'object', properties: { questions: { type: 'array', items: { type: 'object', properties: {
      prompt: { type: 'string' }, category: { type: 'string' }, competency: { type: 'string' },
    }, required: ['prompt', 'category', 'competency'] } } }, required: ['questions'],
  };
  const response = await structuredRequest('interview_questions', prompt, schema, questionsSchema);
  if (response.data.questions.length !== count) throw new HttpError(502, 'AI_INVALID_RESPONSE', 'The AI provider returned the wrong number of interview questions');
  return response;
}

export async function evaluateInterview(context: CandidateContext, questions: Array<{ prompt: string; category: string | null; competency: string | null; answer: string }>) {
  const prompt = [
    'Evaluate a candidate’s mock interview fairly using only the answers provided.',
    'Score evidence and communication, not protected traits, accent, personality, or assumptions.',
    'A short or empty response should receive a low score with specific, constructive feedback.',
    'Ground every rationale and evidence item in the answer text. Do not invent facts.',
    'Return practical feedback. Scores are 0–100 and are coaching estimates, not hiring decisions.',
    '',
    `Target role: ${context.role}; type: ${context.type}; difficulty: ${context.difficulty}`,
    `Question and answer pairs: ${JSON.stringify(questions)}`,
  ].join('\n');
  const schema = {
    type: 'object', properties: {
      summary: { type: 'string' }, overallScore: { type: 'number' },
      strengths: { type: 'array', items: { type: 'string' } }, improvements: { type: 'array', items: { type: 'string' } },
      dimensions: { type: 'array', items: { type: 'object', properties: {
        name: { type: 'string' }, score: { type: 'number' }, rationale: { type: 'string' }, evidence: { type: 'array', items: { type: 'string' } },
      }, required: ['name', 'score', 'rationale', 'evidence'] } },
    }, required: ['summary', 'overallScore', 'strengths', 'improvements', 'dimensions'],
  };
  return structuredRequest('interview_evaluation', prompt, schema, reportSchema);
}

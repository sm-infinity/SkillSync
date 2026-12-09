import { z } from 'zod';
import { HttpError } from '../../lib/http.js';
import { generateStructured } from './gateway/llm-gateway.js';

const qualitySchema = z.object({
  overallScore: z.number().int().min(0).max(100),
  summary: z.string().trim().min(1).max(600),
  dimensions: z.array(z.object({
    name: z.enum(['completeness', 'impact', 'clarity', 'roleAlignment']),
    score: z.number().int().min(0).max(100),
    rationale: z.string().trim().min(1).max(500),
    evidence: z.string().trim().max(240).nullable(),
  }).strict()).length(4),
  sections: z.array(z.object({
    name: z.enum(['summary', 'experience', 'education', 'projects', 'skills', 'certifications']),
    status: z.enum(['present', 'partial', 'missing']),
    evidence: z.string().trim().max(240).nullable(),
  }).strict()).length(6),
  strengths: z.array(z.string().trim().min(1).max(300)).max(5),
  improvements: z.array(z.object({
    priority: z.enum(['high', 'medium', 'low']),
    issue: z.string().trim().min(1).max(240),
    recommendation: z.string().trim().min(1).max(400),
    evidence: z.string().trim().max(240).nullable(),
  }).strict()).max(6),
  roleAlignmentSummary: z.string().trim().min(1).max(500),
}).strict().superRefine((data, context) => {
  const dimensionNames = data.dimensions.map((item) => item.name);
  const sectionNames = data.sections.map((item) => item.name);
  if (new Set(dimensionNames).size !== 4) {
    context.addIssue({ code: 'custom', path: ['dimensions'], message: 'Each score dimension must appear once' });
  }
  if (new Set(sectionNames).size !== 6) {
    context.addIssue({ code: 'custom', path: ['sections'], message: 'Each resume section must appear once' });
  }
});

const qualityJsonSchema = {
  type: 'object',
  properties: {
    overallScore: { type: 'integer', minimum: 0, maximum: 100 },
    summary: { type: 'string' },
    dimensions: { type: 'array', minItems: 4, maxItems: 4, items: { type: 'object', properties: {
      name: { type: 'string', enum: ['completeness', 'impact', 'clarity', 'roleAlignment'] },
      score: { type: 'integer', minimum: 0, maximum: 100 },
      rationale: { type: 'string' }, evidence: { type: ['string', 'null'] },
    }, required: ['name', 'score', 'rationale', 'evidence'] } },
    sections: { type: 'array', minItems: 6, maxItems: 6, items: { type: 'object', properties: {
      name: { type: 'string', enum: ['summary', 'experience', 'education', 'projects', 'skills', 'certifications'] },
      status: { type: 'string', enum: ['present', 'partial', 'missing'] }, evidence: { type: ['string', 'null'] },
    }, required: ['name', 'status', 'evidence'] } },
    strengths: { type: 'array', maxItems: 5, items: { type: 'string' } },
    improvements: { type: 'array', maxItems: 6, items: { type: 'object', properties: {
      priority: { type: 'string', enum: ['high', 'medium', 'low'] },
      issue: { type: 'string' }, recommendation: { type: 'string' }, evidence: { type: ['string', 'null'] },
    }, required: ['priority', 'issue', 'recommendation', 'evidence'] } },
    roleAlignmentSummary: { type: 'string' },
  },
  required: ['overallScore', 'summary', 'dimensions', 'sections', 'strengths', 'improvements', 'roleAlignmentSummary'],
};

function normalize(value: string) {
  return value.toLocaleLowerCase().replace(/\s+/g, ' ').trim();
}

export async function analyzeResumeQuality(input: { text: string; targetRole: string | null }) {
  const resumeText = input.text.slice(0, 60_000);
  const prompt = [
    'Review the resume text below and return only JSON matching the provided schema.',
    'Do not invent facts, achievements, dates, credentials, skills, or sections. Base every judgment on this text.',
    'For evidence fields, include an exact short quote from the resume or null. Never invent a quote.',
    'This is an editorial coaching score, not an ATS score, hiring decision, or prediction of employment.',
    'Use four equally weighted score dimensions: completeness (coverage of relevant resume sections), impact (specific outcomes and evidence), clarity (readability and concrete language), and roleAlignment (evidence relevant to the supplied target role). The overall score is their simple rounded average.',
    'Use this anchored scale for every dimension: 0 means no usable evidence; 25 means weak or mostly absent evidence; 50 means mixed or incomplete evidence; 75 means clear and useful evidence; 100 means unusually strong evidence throughout. Use intermediate values only when the text supports them.',
    'For roleAlignment, if no target role is provided, score only general career specificity and say the target role was not provided.',
    'Assess formatting only when plain text gives direct evidence. Do not infer font, margins, page layout, or visual quality.',
    'Keep recommendations specific, supportive, and actionable. Do not include URLs or paid-service claims.',
    '',
    `Target role: ${input.targetRole ?? 'not provided'}`,
    'Resume text:',
    resumeText,
  ].join('\n');

  const generated = await generateStructured({ feature: 'resume_quality', prompt, jsonSchema: qualityJsonSchema, temperature: 0.15, timeoutMs: 45_000 });
  let parsed: unknown;
  try { parsed = JSON.parse(generated.text); }
  catch { throw new HttpError(502, 'AI_INVALID_RESPONSE', 'The AI provider returned an invalid resume analysis'); }
  const result = qualitySchema.safeParse(parsed);
  if (!result.success) throw new HttpError(502, 'AI_INVALID_RESPONSE', 'The AI provider returned an invalid resume analysis');
  const evidence = [
    ...result.data.dimensions.map((item) => item.evidence),
    ...result.data.sections.map((item) => item.evidence),
    ...result.data.improvements.map((item) => item.evidence),
  ].filter((item): item is string => Boolean(item));
  const normalizedResume = normalize(resumeText);
  if (evidence.some((quote) => !normalizedResume.includes(normalize(quote)))) {
    throw new HttpError(502, 'AI_UNGROUNDED_EVIDENCE', 'The AI provider returned resume evidence that could not be verified');
  }
  const expectedAverage = Math.round(result.data.dimensions.reduce((sum, item) => sum + item.score, 0) / 4);
  if (Math.abs(expectedAverage - result.data.overallScore) > 2) {
    throw new HttpError(502, 'AI_INVALID_SCORE', 'The AI provider returned an inconsistent resume score');
  }
  return {
    result: result.data,
    provider: generated.provider,
    model: generated.model,
    latencyMs: generated.latencyMs,
    inputTokens: generated.inputTokens,
    outputTokens: generated.outputTokens,
    costMicros: generated.costMicros,
  };
}

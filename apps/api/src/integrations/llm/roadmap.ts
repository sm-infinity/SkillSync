import { z } from 'zod';
import { HttpError } from '../../lib/http.js';
import { generateStructured } from './gateway/llm-gateway.js';

const roadmapPlanSchema = z.object({
  title: z.string().trim().min(1).max(160),
  milestones: z.array(z.object({
    title: z.string().trim().min(1).max(160),
    description: z.string().trim().min(1).max(800),
    tasks: z.array(z.object({
      title: z.string().trim().min(1).max(160),
      description: z.string().trim().min(1).max(800),
      estimatedHours: z.number().min(0.5).max(100),
    }).strict()).min(2).max(6),
  }).strict()).min(3).max(6),
}).strict();

export type RoadmapPlan = z.infer<typeof roadmapPlanSchema>;

const roadmapJsonSchema = {
  type: 'object',
  properties: {
    title: { type: 'string' },
    milestones: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          description: { type: 'string' },
          tasks: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                title: { type: 'string' },
                description: { type: 'string' },
                estimatedHours: { type: 'number' },
              },
              required: ['title', 'description', 'estimatedHours'],
            },
          },
        },
        required: ['title', 'description', 'tasks'],
      },
    },
  },
  required: ['title', 'milestones'],
};

export async function generateRoadmap(input: {
  targetRole: string;
  experienceLevel: string | null;
  careerStage: string | null;
  interests: string[];
  currentSkills: string[];
}) {
  const prompt = [
    'Create a practical career preparation roadmap for one candidate.',
    'Use only the career facts below. Do not invent credentials, experience, or completed skills.',
    'Make 3 to 6 milestones in a sensible order. Each milestone must have 2 to 6 concrete, achievable tasks.',
    'Tasks should produce observable progress and avoid vague advice. Keep each description concise.',
    'Do not include URLs, paid-course claims, dates, personal data, or guarantees of employment.',
    'Return only the JSON object that matches the supplied schema.',
    '',
    `Target role: ${input.targetRole}`,
    `Experience level: ${input.experienceLevel ?? 'not specified'}`,
    `Career stage: ${input.careerStage ?? 'not specified'}`,
    `Candidate interests: ${input.interests.length ? input.interests.join(', ') : 'not specified'}`,
    `Declared skills: ${input.currentSkills.length ? input.currentSkills.join(', ') : 'not specified'}`,
  ].join('\n');

  const result = await generateStructured({ feature: 'roadmap', prompt, jsonSchema: roadmapJsonSchema, temperature: 0.35, timeoutMs: 30_000 });
  let parsed: unknown;
  try { parsed = JSON.parse(result.text); }
  catch { throw new HttpError(502, 'AI_INVALID_RESPONSE', 'The AI provider returned an invalid roadmap'); }
  const plan = roadmapPlanSchema.safeParse(parsed);
  if (!plan.success) throw new HttpError(502, 'AI_INVALID_RESPONSE', 'The AI provider returned a roadmap with an invalid structure');
  return { plan: plan.data, provider: result.provider, model: result.model, latencyMs: result.latencyMs, inputTokens: result.inputTokens, outputTokens: result.outputTokens, costMicros: result.costMicros };
}

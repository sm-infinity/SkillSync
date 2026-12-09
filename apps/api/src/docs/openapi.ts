import { env } from '../config/env.js';
import { z } from 'zod';

type Definition = {
  method: string;
  path: string;
  summary: string;
  tag: string;
  operationId: string;
  status?: 200 | 201 | 202 | 204;
  body?: string;
  public?: boolean;
  query?: { name: string; description: string; type?: string; enum?: string[] }[];
  description?: string;
};

const definitions: Definition[] = [
  { method: 'get', path: '/health', summary: 'Check API liveness', tag: 'System', operationId: 'getHealth' },
  { method: 'get', path: '/ready', summary: 'Check database readiness', tag: 'System', operationId: 'getReadiness' },
  { method: 'get', path: '/api/v1/health', summary: 'Check API version and liveness', tag: 'System', operationId: 'getApiHealth', public: true },
  { method: 'get', path: '/openapi.json', summary: 'Get this OpenAPI 3.1 document', tag: 'System', operationId: 'getOpenApiDocument', public: true },
  { method: 'get', path: '/api/v1/auth/me', summary: 'Get the authenticated candidate and profile', tag: 'Profile', operationId: 'getAuthenticatedCandidate' },
  { method: 'get', path: '/api/v1/users/me', summary: 'Get the authenticated candidate profile', tag: 'Profile', operationId: 'getUserProfileAlias' },
  { method: 'patch', path: '/api/v1/users/me', summary: 'Update the authenticated candidate profile', tag: 'Profile', operationId: 'patchUserProfileAlias', body: 'ProfilePatch' },
  { method: 'get', path: '/api/v1/profile', summary: 'Get the candidate profile', tag: 'Profile', operationId: 'getProfile' },
  { method: 'patch', path: '/api/v1/profile', summary: 'Update the candidate profile', tag: 'Profile', operationId: 'patchProfile', body: 'ProfilePatch' },
  { method: 'get', path: '/api/v1/profile/completion', summary: 'Get profile completion status', tag: 'Profile', operationId: 'getProfileCompletion' },
  { method: 'get', path: '/api/v1/onboarding', summary: 'Get onboarding data', tag: 'Onboarding', operationId: 'getOnboarding' },
  { method: 'put', path: '/api/v1/onboarding', summary: 'Save onboarding data', tag: 'Onboarding', operationId: 'putOnboarding', body: 'Onboarding' },
  { method: 'post', path: '/api/v1/onboarding/complete', summary: 'Save and complete onboarding', tag: 'Onboarding', operationId: 'completeOnboarding', body: 'Onboarding' },
  { method: 'get', path: '/api/v1/education', summary: 'List education records', tag: 'Profile', operationId: 'listEducation' },
  { method: 'post', path: '/api/v1/education', summary: 'Create an education record', tag: 'Profile', operationId: 'createEducation', body: 'Education', status: 201 },
  { method: 'patch', path: '/api/v1/education/:id', summary: 'Update an education record', tag: 'Profile', operationId: 'patchEducation', body: 'EducationPatch' },
  { method: 'delete', path: '/api/v1/education/:id', summary: 'Delete an education record', tag: 'Profile', operationId: 'deleteEducation', status: 204 },
  { method: 'get', path: '/api/v1/experience', summary: 'List experience records', tag: 'Profile', operationId: 'listExperience' },
  { method: 'post', path: '/api/v1/experience', summary: 'Create an experience record', tag: 'Profile', operationId: 'createExperience', body: 'Experience', status: 201 },
  { method: 'patch', path: '/api/v1/experience/:id', summary: 'Update an experience record', tag: 'Profile', operationId: 'patchExperience', body: 'ExperiencePatch' },
  { method: 'delete', path: '/api/v1/experience/:id', summary: 'Delete an experience record', tag: 'Profile', operationId: 'deleteExperience', status: 204 },
  { method: 'get', path: '/api/v1/projects', summary: 'List project records', tag: 'Profile', operationId: 'listProjects' },
  { method: 'post', path: '/api/v1/projects', summary: 'Create a project record', tag: 'Profile', operationId: 'createProject', body: 'Project', status: 201 },
  { method: 'patch', path: '/api/v1/projects/:id', summary: 'Update a project record', tag: 'Profile', operationId: 'patchProject', body: 'ProjectPatch' },
  { method: 'delete', path: '/api/v1/projects/:id', summary: 'Delete a project record', tag: 'Profile', operationId: 'deleteProject', status: 204 },
  { method: 'get', path: '/api/v1/skills', summary: 'Search the skill catalogue', tag: 'Skills', operationId: 'searchSkills', query: [{ name: 'q', description: 'Skill name or alias', type: 'string' }] },
  { method: 'get', path: '/api/v1/skills/me', summary: 'List the candidate’s skills', tag: 'Skills', operationId: 'listCandidateSkills' },
  { method: 'put', path: '/api/v1/skills/me', summary: 'Replace candidate-declared skills', tag: 'Skills', operationId: 'putCandidateSkills', body: 'CandidateSkills' },
  { method: 'get', path: '/api/v1/skills/assessments', summary: 'List candidate-reported skill assessments', tag: 'Skills', operationId: 'listSkillAssessments' },
  { method: 'post', path: '/api/v1/skills/assessments', summary: 'Record a candidate-reported skill assessment', tag: 'Skills', operationId: 'createSkillAssessment', body: 'SkillAssessment', status: 201 },
  { method: 'get', path: '/api/v1/skills/gaps', summary: 'Compare candidate skills with a role', tag: 'Skills', operationId: 'getSkillGaps', query: [{ name: 'targetRole', description: 'Target role title', type: 'string' }] },
  { method: 'get', path: '/api/v1/llm/config', summary: 'List provider/model routes used in consent notices', tag: 'AI', operationId: 'getLlmConfig' },
  { method: 'get', path: '/api/v1/jobs', summary: 'Search verified active job listings', tag: 'Jobs', operationId: 'listJobs', query: [
    { name: 'q', description: 'Role or skill search', type: 'string' }, { name: 'company', description: 'Company name', type: 'string' },
    { name: 'location', description: 'Location search', type: 'string' }, { name: 'arrangement', description: 'Work arrangement', enum: ['remote', 'hybrid', 'onsite', 'unknown'] },
    { name: 'employmentType', description: 'Employment type', enum: ['full_time', 'part_time', 'contract', 'internship', 'temporary'] },
    { name: 'entryLevel', description: 'Filter to source-labeled entry, junior, graduate, intern, or up-to-one-year roles', type: 'boolean' },
    { name: 'salaryMin', description: 'Minimum salary', type: 'number' }, { name: 'salaryMax', description: 'Maximum salary', type: 'number' },
  ] },
  { method: 'get', path: '/api/v1/jobs/:id', summary: 'Get an active job listing', tag: 'Jobs', operationId: 'getJob' },
  { method: 'get', path: '/api/v1/jobs/:id/match', summary: 'Get an explainable candidate-job match', tag: 'Jobs', operationId: 'getJobMatch' },
  { method: 'get', path: '/api/v1/companies/recommended', summary: 'Get ranked companies based on candidate context', tag: 'Jobs', operationId: 'getRecommendedCompanies' },
  { method: 'get', path: '/api/v1/saved-jobs', summary: 'List saved jobs', tag: 'Jobs', operationId: 'listSavedJobs' },
  { method: 'post', path: '/api/v1/jobs/:id/save', summary: 'Save a job', tag: 'Jobs', operationId: 'saveJob', status: 201 },
  { method: 'delete', path: '/api/v1/jobs/:id/save', summary: 'Remove a saved job', tag: 'Jobs', operationId: 'unsaveJob', status: 204 },
  { method: 'get', path: '/api/v1/applications', summary: 'List applications and event history', tag: 'Applications', operationId: 'listApplications' },
  { method: 'post', path: '/api/v1/applications', summary: 'Create an application record', tag: 'Applications', operationId: 'createApplication', body: 'ApplicationCreate', status: 201 },
  { method: 'patch', path: '/api/v1/applications/:id', summary: 'Update application status or dates', tag: 'Applications', operationId: 'patchApplication', body: 'ApplicationPatch' },
  { method: 'post', path: '/api/v1/applications/:id/notes', summary: 'Add an application note', tag: 'Applications', operationId: 'createApplicationNote', body: 'ApplicationNote', status: 201 },
  { method: 'delete', path: '/api/v1/applications/:id/notes/:noteId', summary: 'Delete an application note', tag: 'Applications', operationId: 'deleteApplicationNote', status: 204 },
  { method: 'delete', path: '/api/v1/applications/:id', summary: 'Delete an application', tag: 'Applications', operationId: 'deleteApplication', status: 204 },
  { method: 'get', path: '/api/v1/dashboard/overview', summary: 'Get candidate dashboard metrics', tag: 'Dashboard', operationId: 'getDashboardOverview' },
  { method: 'get', path: '/api/v1/notifications', summary: 'List recent in-app notifications', tag: 'Notifications', operationId: 'listNotifications', query: [{ name: 'limit', description: 'Maximum number of notifications (1–50)', type: 'integer' }] },
  { method: 'post', path: '/api/v1/notifications/read-all', summary: 'Mark all notifications as read', tag: 'Notifications', operationId: 'markAllNotificationsRead' },
  { method: 'post', path: '/api/v1/notifications/:id/read', summary: 'Mark a notification as read', tag: 'Notifications', operationId: 'markNotificationRead' },
  { method: 'get', path: '/api/v1/roadmaps', summary: 'List candidate roadmaps and task progress', tag: 'Roadmaps', operationId: 'listRoadmaps' },
  { method: 'post', path: '/api/v1/roadmaps/generate', summary: 'Generate a personalized roadmap', tag: 'Roadmaps', operationId: 'generateRoadmap', body: 'RoadmapGenerate', status: 201, description: 'Requires explicit consent for profile context sent to configured roadmap providers. Optional includeInterviewFeedback adds local practice tasks from the latest completed interview rubric without sending interview answers or scores to those providers.' },
  { method: 'patch', path: '/api/v1/roadmaps/:roadmapId/tasks/:taskId', summary: 'Update roadmap task progress', tag: 'Roadmaps', operationId: 'patchRoadmapTask', body: 'RoadmapTaskPatch' },
  { method: 'patch', path: '/api/v1/roadmaps/:roadmapId/tasks/:taskId/details', summary: 'Edit a roadmap task', tag: 'Roadmaps', operationId: 'editRoadmapTask', body: 'RoadmapTaskEdit' },
  { method: 'patch', path: '/api/v1/roadmaps/:roadmapId/milestones/:milestoneId', summary: 'Edit or reschedule a roadmap milestone', tag: 'Roadmaps', operationId: 'patchRoadmapMilestone', body: 'RoadmapMilestonePatch' },
  { method: 'post', path: '/api/v1/roadmaps/:roadmapId/milestones/:milestoneId/tasks', summary: 'Add a custom activity to a roadmap milestone', tag: 'Roadmaps', operationId: 'addRoadmapTask', body: 'RoadmapCustomTask', status: 201 },
  { method: 'get', path: '/api/v1/interviews', summary: 'List interview sessions', tag: 'Interviews', operationId: 'listInterviews' },
  { method: 'post', path: '/api/v1/interviews', summary: 'Create a consented mock interview', tag: 'Interviews', operationId: 'createInterview', body: 'InterviewCreate', status: 201, description: 'Voice transcript retention is a separate optional consent and defaults to disabled.' },
  { method: 'get', path: '/api/v1/interviews/:sessionId', summary: 'Get an interview session and report', tag: 'Interviews', operationId: 'getInterview' },
  { method: 'post', path: '/api/v1/interviews/:sessionId/start', summary: 'Start an interview', tag: 'Interviews', operationId: 'startInterview' },
  { method: 'post', path: '/api/v1/interviews/:sessionId/voice', summary: 'Create a short-lived LiveKit participant token', tag: 'Interviews', operationId: 'createInterviewVoiceConnection', description: 'The agent forwards and stores transcript text only when the session has a current, explicit voice transcript consent.' },
  { method: 'post', path: '/api/v1/interviews/:sessionId/questions/:questionId/answer', summary: 'Save a written interview answer', tag: 'Interviews', operationId: 'submitInterviewAnswer', body: 'InterviewAnswer', status: 201 },
  { method: 'post', path: '/api/v1/interviews/:sessionId/complete', summary: 'Evaluate written answers and complete an interview', tag: 'Interviews', operationId: 'completeInterview' },
  { method: 'post', path: '/api/v1/interviews/:sessionId/abandon', summary: 'Abandon an interview session', tag: 'Interviews', operationId: 'abandonInterview' },
  { method: 'delete', path: '/api/v1/interviews/:sessionId', summary: 'Delete an interview session and its saved answers and report', tag: 'Interviews', operationId: 'deleteInterview' },
  { method: 'get', path: '/api/v1/resumes', summary: 'List resumes and processing state', tag: 'Resumes', operationId: 'listResumes' },
  { method: 'post', path: '/api/v1/resumes/upload-url', summary: 'Create a short-lived private resume upload URL', tag: 'Resumes', operationId: 'createResumeUpload', body: 'ResumeUpload', status: 201 },
  { method: 'post', path: '/api/v1/resumes/confirm-upload', summary: 'Verify and confirm an uploaded resume', tag: 'Resumes', operationId: 'confirmResumeUpload', body: 'ResumeConfirm' },
  { method: 'post', path: '/api/v1/resumes/:resumeId/analyze', summary: 'Queue resume document processing', tag: 'Resumes', operationId: 'analyzeResume', status: 202 },
  { method: 'get', path: '/api/v1/resumes/:resumeId/processing-status', summary: 'Get resume processing status', tag: 'Resumes', operationId: 'getResumeProcessingStatus' },
  { method: 'get', path: '/api/v1/resumes/:resumeId/analysis', summary: 'Get resume extraction and analysis', tag: 'Resumes', operationId: 'getResumeAnalysis' },
  { method: 'post', path: '/api/v1/resumes/:resumeId/profile-extraction', summary: 'Request consented profile extraction', tag: 'Resumes', operationId: 'extractResumeProfile', body: 'Consent' },
  { method: 'post', path: '/api/v1/resumes/:resumeId/entities/:entityId/confirm', summary: 'Confirm an extracted resume detail', tag: 'Resumes', operationId: 'confirmResumeEntity', body: 'ResumeEntityConfirm' },
  { method: 'delete', path: '/api/v1/resumes/:resumeId/entities/:entityId', summary: 'Dismiss an extracted resume detail', tag: 'Resumes', operationId: 'dismissResumeEntity' },
  { method: 'delete', path: '/api/v1/resumes/:resumeId/profile-extraction', summary: 'Withdraw profile extraction consent', tag: 'Resumes', operationId: 'withdrawProfileExtractionConsent' },
  { method: 'post', path: '/api/v1/resumes/:resumeId/quality-analysis', summary: 'Request consented resume quality feedback', tag: 'Resumes', operationId: 'analyzeResumeQuality', body: 'ResumeQualityConsent', status: 201 },
  { method: 'delete', path: '/api/v1/resumes/:resumeId/quality-analysis', summary: 'Withdraw resume quality analysis consent', tag: 'Resumes', operationId: 'withdrawResumeQualityConsent' },
  { method: 'get', path: '/api/v1/resumes/:resumeId/download', summary: 'Create a short-lived resume download URL', tag: 'Resumes', operationId: 'downloadResume' },
  { method: 'delete', path: '/api/v1/resumes/:resumeId', summary: 'Delete a resume and its stored files', tag: 'Resumes', operationId: 'deleteResume', status: 204 },
  { method: 'get', path: '/api/v1/privacy/export', summary: 'Download account data and temporary active-resume links', tag: 'Privacy', operationId: 'exportAccountData', description: 'Resume download links expire after 15 minutes.' },
  { method: 'delete', path: '/api/v1/privacy/account', summary: 'Permanently delete the account and Clerk identity', tag: 'Privacy', operationId: 'deleteAccount', body: 'AccountDeletion', status: 204 },
];

const schemas: Record<string, unknown> = {
  ApiSuccess: { type: 'object', required: ['success', 'data'], properties: { success: { const: true }, data: {} } },
  ApiError: { type: 'object', required: ['success', 'error'], properties: { success: { const: false }, error: { type: 'object', required: ['code', 'message'], properties: { code: { type: 'string' }, message: { type: 'string' } } } } },
};

export function registerOpenApiRequestSchemas(requestSchemas: Record<string, z.ZodType>): void {
  for (const [name, schema] of Object.entries(requestSchemas)) {
    schemas[name] = z.toJSONSchema(schema, { io: 'input' });
  }
}

function toOpenApiPath(path: string): string {
  return path.replace(/:([^/]+)/g, '{$1}');
}

function operation(definition: Definition) {
  const responses: Record<string, unknown> = {};
  const status = definition.status ?? 200;
  if (status !== 204) {
    responses[String(status)] = {
      description: status === 202 ? 'Request accepted for background processing.' : 'Successful response.',
      content: { 'application/json': { schema: { $ref: '#/components/schemas/ApiSuccess' } } },
    };
  } else {
    responses['204'] = { description: 'Operation completed successfully; no response body.' };
  }
  for (const [code, description] of Object.entries({ '400': 'Invalid request.', '401': 'Missing or invalid Clerk session.', '403': 'Origin or access not allowed.', '404': 'Resource not found.', '409': 'Conflicting resource state.', '413': 'Request body is too large.', '429': 'Rate limit exceeded.', '500': 'Unexpected server error.', '503': 'A required dependency is unavailable.' })) {
    responses[code] = { description, content: { 'application/json': { schema: { $ref: '#/components/schemas/ApiError' } } } };
  }
  const pathParameters = [...definition.path.matchAll(/:([^/]+)/g)].map((match) => ({ name: match[1], in: 'path', required: true, schema: { type: 'string', format: 'uuid' } }));
  const queryParameters = (definition.query ?? []).map((parameter) => ({ name: parameter.name, in: 'query', required: false, description: parameter.description, schema: { type: parameter.type ?? 'string', ...(parameter.enum ? { enum: parameter.enum } : {}) } }));
  return {
    operationId: definition.operationId,
    summary: definition.summary,
    ...(definition.description ? { description: definition.description } : {}),
    tags: [definition.tag],
    ...(definition.path.startsWith('/api/v1/') && !definition.public ? { security: [{ ClerkBearer: [] }] } : {}),
    ...([...pathParameters, ...queryParameters].length ? { parameters: [...pathParameters, ...queryParameters] } : {}),
    ...(definition.body ? { requestBody: { required: true, content: { 'application/json': { schema: { $ref: `#/components/schemas/${definition.body}` } } } } } : {}),
    responses,
  };
}

const paths: Record<string, Record<string, unknown>> = {};
for (const definition of definitions) {
  const path = toOpenApiPath(definition.path);
  paths[path] ??= {};
  paths[path]![definition.method] = operation(definition);
}

export const openApiDocument = {
  openapi: '3.1.0',
  info: { title: 'SkillSync API', version: '1.0.0', description: 'Authenticated API for SkillSync profiles, resumes, skills, verified job discovery, applications, interviews, roadmaps, and privacy controls.' },
  servers: [{ url: env.apiBaseUrl }],
  tags: [...new Set(definitions.map((definition) => definition.tag))].map((name) => ({ name })),
  paths,
  components: {
    securitySchemes: { ClerkBearer: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT', description: 'Clerk session token obtained by the signed-in SkillSync client.' } },
    schemas,
  },
} as const;

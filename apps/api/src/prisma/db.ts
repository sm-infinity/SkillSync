import { PrismaPg } from '@prisma/adapter-pg';
import type * as Models from '../../generated/prisma/client.js';
import { PrismaClient } from '../../generated/prisma/client.js';
import { env } from '../config/env.js';

const adapter = new PrismaPg({ connectionString: env.databaseUrl });
export const prisma = new PrismaClient({ adapter });

type Executor = Record<string, any>;
type Filter = Record<string, unknown>;
type ModelRows = {
  User: Models.User; UserProfile: Models.UserProfile; UserPreference: Models.UserPreference;
  Education: Models.Education; Experience: Models.Experience; Project: Models.Project;
  SocialLink: Models.SocialLink; UserConsent: Models.UserConsent; SkillCategory: Models.SkillCategory;
  Skill: Models.Skill; SkillAlias: Models.SkillAlias; UserSkill: Models.UserSkill;
  SkillAssessment: Models.SkillAssessment; SkillEvidence: Models.SkillEvidence; Resume: Models.Resume;
  ResumeVersion: Models.ResumeVersion; ResumeProcessingJob: Models.ResumeProcessingJob; ResumeSection: Models.ResumeSection;
  ResumeExtractedEntity: Models.ResumeExtractedEntity; ResumeAnalysis: Models.ResumeAnalysis; ResumeSkill: Models.ResumeSkill;
  Company: Models.Company; JobSource: Models.JobSource; JobSourceIngestion: Models.JobSourceIngestion;
  JobIngestionRun: Models.JobIngestionRun; Job: Models.Job; JobSkill: Models.JobSkill; JobLocation: Models.JobLocation;
  JobMatch: Models.JobMatch; MatchExplanation: Models.MatchExplanation; SavedJob: Models.SavedJob;
  Application: Models.Application; ApplicationEvent: Models.ApplicationEvent; ApplicationNote: Models.ApplicationNote;
  InterviewSession: Models.InterviewSession; InterviewConfiguration: Models.InterviewConfiguration;
  InterviewQuestion: Models.InterviewQuestion; InterviewResponse: Models.InterviewResponse;
  InterviewTranscript: Models.InterviewTranscript; InterviewEvaluation: Models.InterviewEvaluation;
  InterviewReport: Models.InterviewReport; Roadmap: Models.Roadmap; RoadmapMilestone: Models.RoadmapMilestone;
  RoadmapTask: Models.RoadmapTask; TaskProgress: Models.TaskProgress; RoadmapRecommendation: Models.RoadmapRecommendation;
  LLMRequest: Models.LLMRequest; AIUsageRecord: Models.AIUsageRecord; EmbeddingRecord: Models.EmbeddingRecord;
  ModelConfiguration: Models.ModelConfiguration; ProcessingJob: Models.ProcessingJob; AuditLog: Models.AuditLog;
  Notification: Models.Notification;
};
type QueryApi<Row> = {
  where: (where: Filter) => QueryApi<Row>;
  all: () => Promise<Row[]>;
  first: () => Promise<Row | null>;
  update: (data: Record<string, unknown>) => Promise<Row | null>;
  delete: () => Promise<Row | null>;
};
type ModelApi<Row> = {
  all: () => Promise<Row[]>;
  where: (where: Partial<Row>) => QueryApi<Row>;
  select: <Field extends keyof Row>(...fields: Field[]) => QueryApi<Pick<Row, Field>>;
  create: (data: Record<string, unknown>) => Promise<Row>;
};
type CompatDatabase = {
  orm: { public: { [Model in keyof ModelRows]: ModelApi<ModelRows[Model]> } };
  transaction: <Result>(callback: (tx: CompatDatabase) => Promise<Result>) => Promise<Result>;
  close: () => Promise<void>;
};

/**
 * This typed compatibility surface keeps existing module call sites stable
 * while routing every read/write through the generated Prisma ORM 7 client.
 */
function createModel(client: Executor, modelName: string) {
  const delegate = client[modelName[0]!.toLowerCase() + modelName.slice(1)] as Executor;
  if (!delegate) throw new Error(`Prisma model delegate is missing: ${modelName}`);

  return {
    all: () => delegate.findMany(),
    where: (where: Filter) => createQuery(delegate, where),
    select: (...fields: string[]) => createQuery(delegate, {}, fields),
    create: (data: Record<string, unknown>) => delegate.create({ data }),
  };
}

function createQuery(delegate: Executor, where: Filter, fields?: string[]) {
  const select = fields?.length ? Object.fromEntries(fields.map((field) => [field, true])) : undefined;
  return {
    where: (additional: Filter) => createQuery(delegate, { ...where, ...additional }, fields),
    all: () => delegate.findMany({ where, ...(select ? { select } : {}) }),
    first: () => delegate.findFirst({ where, ...(select ? { select } : {}) }),
    update: async (data: Record<string, unknown>) => {
      const current = await delegate.findFirst({ where, select: { id: true } });
      if (!current) return null;
      return delegate.update({ where: { id: current.id }, data });
    },
    delete: async () => {
      const current = await delegate.findFirst({ where, select: { id: true } });
      if (!current) return null;
      return delegate.delete({ where: { id: current.id } });
    },
  };
}

function createDatabase(client: Executor): CompatDatabase {
  const publicModels = new Proxy({}, {
    get: (_target, modelName) => typeof modelName === 'string' ? createModel(client, modelName) : undefined,
  }) as CompatDatabase['orm']['public'];
  return {
    orm: { public: publicModels },
    transaction: <T>(callback: (tx: ReturnType<typeof createDatabase>) => Promise<T>) =>
      (client as PrismaClient).$transaction((tx) => callback(createDatabase(tx as unknown as Executor))),
    close: () => (client as PrismaClient).$disconnect(),
  } as unknown as CompatDatabase;
}

export const db = createDatabase(prisma);

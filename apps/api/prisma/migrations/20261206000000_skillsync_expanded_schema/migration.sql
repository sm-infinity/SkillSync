-- Enable pgvector before creating the vector column.
CREATE EXTENSION IF NOT EXISTS "vector";

-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateTable
CREATE TABLE "User" (
    "id" UUID NOT NULL,
    "clerkUserId" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserProfile" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "fullName" TEXT,
    "phone" TEXT,
    "location" TEXT,
    "headline" TEXT,
    "biography" TEXT,
    "portfolioUrl" TEXT,
    "githubUrl" TEXT,
    "linkedinUrl" TEXT,
    "careerStage" TEXT,
    "experienceLevel" TEXT,
    "profileCompletion" INTEGER NOT NULL DEFAULT 0,
    "onboardingCompleted" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UserProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserPreference" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "preferredRoles" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "preferredCountries" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "preferredCities" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "preferredWorkModes" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "preferredEmployment" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "interestedSkills" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "searchRegion" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UserPreference_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Education" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "institution" TEXT NOT NULL,
    "degree" TEXT,
    "fieldOfStudy" TEXT,
    "location" TEXT,
    "startDate" DATE,
    "endDate" DATE,
    "graduationYear" INTEGER,
    "grade" TEXT,
    "isCurrent" BOOLEAN NOT NULL DEFAULT false,
    "description" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Education_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Experience" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "company" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "location" TEXT,
    "employmentType" TEXT,
    "startDate" DATE,
    "endDate" DATE,
    "isCurrent" BOOLEAN NOT NULL DEFAULT false,
    "description" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Experience_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Project" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "role" TEXT,
    "projectUrl" TEXT,
    "repositoryUrl" TEXT,
    "startDate" DATE,
    "endDate" DATE,
    "technologies" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Project_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SocialLink" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "label" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SocialLink_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserConsent" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "purpose" TEXT NOT NULL,
    "granted" BOOLEAN NOT NULL,
    "policyVersion" TEXT NOT NULL,
    "recordedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "withdrawnAt" TIMESTAMPTZ(3),

    CONSTRAINT "UserConsent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SkillCategory" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,

    CONSTRAINT "SkillCategory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Skill" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "normalized" TEXT NOT NULL,
    "description" TEXT,
    "categoryId" UUID,

    CONSTRAINT "Skill_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SkillAlias" (
    "id" UUID NOT NULL,
    "skillId" UUID NOT NULL,
    "alias" TEXT NOT NULL,
    "normalized" TEXT NOT NULL,

    CONSTRAINT "SkillAlias_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserSkill" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "skillId" UUID NOT NULL,
    "proficiency" TEXT,
    "source" TEXT NOT NULL,
    "yearsExperience" DOUBLE PRECISION,
    "isVerified" BOOLEAN NOT NULL DEFAULT false,
    "lastAssessedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UserSkill_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SkillAssessment" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "skillId" UUID,
    "score" DOUBLE PRECISION,
    "proficiency" TEXT,
    "source" TEXT NOT NULL,
    "evidence" TEXT,
    "assessedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SkillAssessment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SkillEvidence" (
    "id" UUID NOT NULL,
    "skillId" UUID NOT NULL,
    "sourceType" TEXT NOT NULL,
    "sourceId" UUID,
    "excerpt" TEXT,
    "confidence" DOUBLE PRECISION,
    "provenance" JSONB,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SkillEvidence_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Resume" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'uploaded',
    "currentVersionId" UUID,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deletedAt" TIMESTAMPTZ(3),

    CONSTRAINT "Resume_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ResumeVersion" (
    "id" UUID NOT NULL,
    "resumeId" UUID NOT NULL,
    "version" INTEGER NOT NULL,
    "objectKey" TEXT NOT NULL,
    "originalName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "fileSize" BIGINT NOT NULL,
    "checksum" TEXT,
    "uploadedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "processingStatus" TEXT NOT NULL DEFAULT 'pending',
    "extractedTextKey" TEXT,
    "corrections" JSONB,

    CONSTRAINT "ResumeVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ResumeProcessingJob" (
    "id" UUID NOT NULL,
    "resumeId" UUID NOT NULL,
    "versionId" UUID NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "queueJobId" TEXT,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "errorCode" TEXT,
    "errorMessage" TEXT,
    "startedAt" TIMESTAMPTZ(3),
    "completedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ResumeProcessingJob_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ResumeSection" (
    "id" UUID NOT NULL,
    "versionId" UUID NOT NULL,
    "sectionType" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "pageNumber" INTEGER,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "provenance" JSONB,

    CONSTRAINT "ResumeSection_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ResumeExtractedEntity" (
    "id" UUID NOT NULL,
    "versionId" UUID NOT NULL,
    "entityType" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "confidence" DOUBLE PRECISION,
    "verified" BOOLEAN NOT NULL DEFAULT false,
    "provenance" JSONB,

    CONSTRAINT "ResumeExtractedEntity_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ResumeAnalysis" (
    "id" UUID NOT NULL,
    "versionId" UUID NOT NULL,
    "analysisVersion" TEXT NOT NULL,
    "modelProvider" TEXT,
    "modelName" TEXT,
    "overallScore" DOUBLE PRECISION,
    "result" JSONB NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ResumeAnalysis_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ResumeSkill" (
    "id" UUID NOT NULL,
    "versionId" UUID NOT NULL,
    "skillId" UUID NOT NULL,
    "evidence" TEXT,
    "confidence" DOUBLE PRECISION,

    CONSTRAINT "ResumeSkill_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Company" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "normalized" TEXT NOT NULL,
    "websiteUrl" TEXT,
    "logoUrl" TEXT,
    "description" TEXT,

    CONSTRAINT "Company_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "JobSource" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "baseUrl" TEXT,
    "termsUrl" TEXT,
    "isEnabled" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "JobSource_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "JobSourceIngestion" (
    "id" UUID NOT NULL,
    "sourceId" UUID NOT NULL,
    "externalId" TEXT NOT NULL,
    "externalUrl" TEXT,
    "contentHash" TEXT,
    "firstSeenAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeenAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "jobId" UUID,

    CONSTRAINT "JobSourceIngestion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "JobIngestionRun" (
    "id" UUID NOT NULL,
    "sourceId" UUID NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "startedAt" TIMESTAMPTZ(3),
    "completedAt" TIMESTAMPTZ(3),
    "fetchedCount" INTEGER NOT NULL DEFAULT 0,
    "error" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "JobIngestionRun_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Job" (
    "id" UUID NOT NULL,
    "companyId" UUID,
    "sourceId" UUID NOT NULL,
    "sourceExternalId" TEXT,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "location" TEXT,
    "country" TEXT,
    "arrangement" TEXT NOT NULL DEFAULT 'unknown',
    "employmentType" TEXT,
    "seniority" TEXT,
    "minExperience" DOUBLE PRECISION,
    "maxExperience" DOUBLE PRECISION,
    "salaryMin" numeric,
    "salaryMax" numeric,
    "salaryCurrency" TEXT,
    "applicationUrl" TEXT NOT NULL,
    "publishedAt" TIMESTAMPTZ(3),
    "lastVerifiedAt" TIMESTAMPTZ(3),
    "expiresAt" TIMESTAMPTZ(3),
    "status" TEXT NOT NULL DEFAULT 'unverified',
    "descriptionHash" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Job_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "JobSkill" (
    "id" UUID NOT NULL,
    "jobId" UUID NOT NULL,
    "skillId" UUID NOT NULL,
    "isRequired" BOOLEAN NOT NULL DEFAULT true,
    "importance" DOUBLE PRECISION,

    CONSTRAINT "JobSkill_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "JobLocation" (
    "id" UUID NOT NULL,
    "jobId" UUID NOT NULL,
    "country" TEXT,
    "city" TEXT,
    "region" TEXT,
    "isRemote" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "JobLocation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "JobMatch" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "jobId" UUID NOT NULL,
    "algorithmVersion" TEXT NOT NULL,
    "totalScore" DOUBLE PRECISION NOT NULL,
    "componentScores" JSONB NOT NULL,
    "computedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "JobMatch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MatchExplanation" (
    "id" UUID NOT NULL,
    "matchId" UUID NOT NULL,
    "matchedSkills" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "missingSkills" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "experienceFit" DOUBLE PRECISION,
    "locationFit" DOUBLE PRECISION,
    "explanation" TEXT NOT NULL,
    "evidence" JSONB,

    CONSTRAINT "MatchExplanation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SavedJob" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "jobId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SavedJob_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Application" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "jobId" UUID,
    "companyName" TEXT NOT NULL,
    "jobTitle" TEXT NOT NULL,
    "applicationUrl" TEXT,
    "status" TEXT NOT NULL DEFAULT 'interested',
    "appliedAt" TIMESTAMPTZ(3),
    "nextStepAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Application_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ApplicationEvent" (
    "id" UUID NOT NULL,
    "applicationId" UUID NOT NULL,
    "fromStatus" TEXT,
    "toStatus" TEXT NOT NULL,
    "note" TEXT,
    "occurredAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ApplicationEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ApplicationNote" (
    "id" UUID NOT NULL,
    "applicationId" UUID NOT NULL,
    "body" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ApplicationNote_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InterviewSession" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "jobId" UUID,
    "targetRole" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "difficulty" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "livekitRoom" TEXT,
    "rubricVersion" TEXT,
    "consentRecordedAt" TIMESTAMPTZ(3),
    "startedAt" TIMESTAMPTZ(3),
    "endedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InterviewSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InterviewConfiguration" (
    "id" UUID NOT NULL,
    "sessionId" UUID NOT NULL,
    "questionCount" INTEGER NOT NULL,
    "timeLimit" INTEGER,
    "focusAreas" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "settings" JSONB,

    CONSTRAINT "InterviewConfiguration_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InterviewQuestion" (
    "id" UUID NOT NULL,
    "sessionId" UUID NOT NULL,
    "sequence" INTEGER NOT NULL,
    "prompt" TEXT NOT NULL,
    "category" TEXT,
    "competency" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InterviewQuestion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InterviewResponse" (
    "id" UUID NOT NULL,
    "questionId" UUID NOT NULL,
    "answerText" TEXT,
    "durationSec" INTEGER,
    "submittedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InterviewResponse_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InterviewTranscript" (
    "id" UUID NOT NULL,
    "sessionId" UUID NOT NULL,
    "speaker" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "sequence" INTEGER NOT NULL,
    "occurredAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InterviewTranscript_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InterviewEvaluation" (
    "id" UUID NOT NULL,
    "sessionId" UUID NOT NULL,
    "dimension" TEXT NOT NULL,
    "score" DOUBLE PRECISION NOT NULL,
    "rationale" TEXT NOT NULL,
    "evidence" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "rubricVersion" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InterviewEvaluation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InterviewReport" (
    "id" UUID NOT NULL,
    "sessionId" UUID NOT NULL,
    "overallScore" DOUBLE PRECISION,
    "summary" TEXT NOT NULL,
    "strengths" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "improvements" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "result" JSONB NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InterviewReport_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Roadmap" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "targetRole" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'active',
    "sourceSnapshot" JSONB,
    "algorithmVersion" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Roadmap_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RoadmapMilestone" (
    "id" UUID NOT NULL,
    "roadmapId" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "dueDate" DATE,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "RoadmapMilestone_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RoadmapTask" (
    "id" UUID NOT NULL,
    "milestoneId" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "resourceUrl" TEXT,
    "estimatedHours" DOUBLE PRECISION,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "RoadmapTask_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TaskProgress" (
    "id" UUID NOT NULL,
    "taskId" UUID NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'not_started',
    "completedAt" TIMESTAMPTZ(3),
    "notes" TEXT,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TaskProgress_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RoadmapRecommendation" (
    "id" UUID NOT NULL,
    "roadmapId" UUID NOT NULL,
    "jobId" UUID,
    "reason" TEXT NOT NULL,
    "metadata" JSONB,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RoadmapRecommendation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LLMRequest" (
    "id" UUID NOT NULL,
    "feature" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "promptVersion" TEXT,
    "inputTokens" INTEGER,
    "outputTokens" INTEGER,
    "latencyMs" INTEGER,
    "errorCode" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LLMRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AIUsageRecord" (
    "id" UUID NOT NULL,
    "requestId" UUID NOT NULL,
    "provider" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "inputTokens" INTEGER NOT NULL DEFAULT 0,
    "outputTokens" INTEGER NOT NULL DEFAULT 0,
    "costMicros" BIGINT,
    "recordedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AIUsageRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmbeddingRecord" (
    "id" UUID NOT NULL,
    "userId" UUID,
    "sourceType" TEXT NOT NULL,
    "sourceId" UUID NOT NULL,
    "model" TEXT NOT NULL,
    "dimensions" INTEGER NOT NULL,
    "contentHash" TEXT NOT NULL,
    "vector" vector(1536),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "EmbeddingRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ModelConfiguration" (
    "id" UUID NOT NULL,
    "feature" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "capabilities" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "parameters" JSONB,
    "isEnabled" BOOLEAN NOT NULL DEFAULT true,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ModelConfiguration_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProcessingJob" (
    "id" UUID NOT NULL,
    "queue" TEXT NOT NULL,
    "queueJobId" TEXT,
    "jobType" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "errorCode" TEXT,
    "errorMessage" TEXT,
    "startedAt" TIMESTAMPTZ(3),
    "completedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProcessingJob_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" UUID NOT NULL,
    "userId" UUID,
    "action" TEXT NOT NULL,
    "resource" TEXT NOT NULL,
    "resourceId" UUID,
    "ipAddress" TEXT,
    "metadata" JSONB,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Notification" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "readAt" TIMESTAMPTZ(3),
    "metadata" JSONB,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);


-- Preserve non-null array semantics and database enum/array constraints.
ALTER TABLE "InterviewConfiguration" ALTER COLUMN "focusAreas" SET NOT NULL;
ALTER TABLE "InterviewEvaluation" ALTER COLUMN "evidence" SET NOT NULL;
ALTER TABLE "InterviewReport" ALTER COLUMN "improvements" SET NOT NULL;
ALTER TABLE "InterviewReport" ALTER COLUMN "strengths" SET NOT NULL;
ALTER TABLE "MatchExplanation" ALTER COLUMN "matchedSkills" SET NOT NULL;
ALTER TABLE "MatchExplanation" ALTER COLUMN "missingSkills" SET NOT NULL;
ALTER TABLE "ModelConfiguration" ALTER COLUMN "capabilities" SET NOT NULL;
ALTER TABLE "Project" ALTER COLUMN "technologies" SET NOT NULL;
ALTER TABLE "UserPreference" ALTER COLUMN "interestedSkills" SET NOT NULL;
ALTER TABLE "UserPreference" ALTER COLUMN "preferredCities" SET NOT NULL;
ALTER TABLE "UserPreference" ALTER COLUMN "preferredCountries" SET NOT NULL;
ALTER TABLE "UserPreference" ALTER COLUMN "preferredEmployment" SET NOT NULL;
ALTER TABLE "UserPreference" ALTER COLUMN "preferredRoles" SET NOT NULL;
ALTER TABLE "UserPreference" ALTER COLUMN "preferredWorkModes" SET NOT NULL;
ALTER TABLE "Application" ADD CONSTRAINT "Application_status_check_19f4116b" CHECK ("status" IN ('interested', 'saved', 'applied', 'assessment', 'interview', 'offer', 'rejected', 'withdrawn'));
ALTER TABLE "ApplicationEvent" ADD CONSTRAINT "ApplicationEvent_fromStatus_check_bf32088b" CHECK ("fromStatus" IN ('interested', 'saved', 'applied', 'assessment', 'interview', 'offer', 'rejected', 'withdrawn'));
ALTER TABLE "ApplicationEvent" ADD CONSTRAINT "ApplicationEvent_toStatus_check_bca3f457" CHECK ("toStatus" IN ('interested', 'saved', 'applied', 'assessment', 'interview', 'offer', 'rejected', 'withdrawn'));
ALTER TABLE "Experience" ADD CONSTRAINT "Experience_employmentType_check_c82dd8a6" CHECK ("employmentType" IN ('full_time', 'part_time', 'contract', 'internship', 'temporary'));
ALTER TABLE "InterviewConfiguration" ADD CONSTRAINT "InterviewConfiguration_focusAreas_elem_not_null_222c8e05" CHECK (array_position("focusAreas", NULL) IS NULL);
ALTER TABLE "InterviewEvaluation" ADD CONSTRAINT "InterviewEvaluation_evidence_elem_not_null_baca93e3" CHECK (array_position("evidence", NULL) IS NULL);
ALTER TABLE "InterviewReport" ADD CONSTRAINT "InterviewReport_improvements_elem_not_null_2cf10b6b" CHECK (array_position("improvements", NULL) IS NULL);
ALTER TABLE "InterviewReport" ADD CONSTRAINT "InterviewReport_strengths_elem_not_null_6d81061e" CHECK (array_position("strengths", NULL) IS NULL);
ALTER TABLE "InterviewSession" ADD CONSTRAINT "InterviewSession_status_check_5801b4e8" CHECK ("status" IN ('draft', 'ready', 'in_progress', 'completed', 'abandoned', 'failed'));
ALTER TABLE "InterviewSession" ADD CONSTRAINT "InterviewSession_type_check_548eb47a" CHECK ("type" IN ('behavioral', 'technical', 'system_design', 'mixed'));
ALTER TABLE "Job" ADD CONSTRAINT "Job_arrangement_check_f5551592" CHECK ("arrangement" IN ('remote', 'hybrid', 'onsite', 'unknown'));
ALTER TABLE "Job" ADD CONSTRAINT "Job_employmentType_check_c82dd8a6" CHECK ("employmentType" IN ('full_time', 'part_time', 'contract', 'internship', 'temporary'));
ALTER TABLE "Job" ADD CONSTRAINT "Job_status_check_8ca0403d" CHECK ("status" IN ('active', 'closed', 'expired', 'unverified'));
ALTER TABLE "JobIngestionRun" ADD CONSTRAINT "JobIngestionRun_status_check_0af6a985" CHECK ("status" IN ('pending', 'queued', 'processing', 'completed', 'failed', 'cancelled'));
ALTER TABLE "LLMRequest" ADD CONSTRAINT "LLMRequest_status_check_0af6a985" CHECK ("status" IN ('pending', 'queued', 'processing', 'completed', 'failed', 'cancelled'));
ALTER TABLE "MatchExplanation" ADD CONSTRAINT "MatchExplanation_matchedSkills_elem_not_null_a3ee87c0" CHECK (array_position("matchedSkills", NULL) IS NULL);
ALTER TABLE "MatchExplanation" ADD CONSTRAINT "MatchExplanation_missingSkills_elem_not_null_d4dcc2ec" CHECK (array_position("missingSkills", NULL) IS NULL);
ALTER TABLE "ModelConfiguration" ADD CONSTRAINT "ModelConfiguration_capabilities_elem_not_null_7648f0ee" CHECK (array_position("capabilities", NULL) IS NULL);
ALTER TABLE "ProcessingJob" ADD CONSTRAINT "ProcessingJob_status_check_0af6a985" CHECK ("status" IN ('pending', 'queued', 'processing', 'completed', 'failed', 'cancelled'));
ALTER TABLE "Project" ADD CONSTRAINT "Project_technologies_elem_not_null_89b37e18" CHECK (array_position("technologies", NULL) IS NULL);
ALTER TABLE "Resume" ADD CONSTRAINT "Resume_status_check_1e1d99b1" CHECK ("status" IN ('uploaded', 'processing', 'ready', 'failed', 'archived'));
ALTER TABLE "ResumeProcessingJob" ADD CONSTRAINT "ResumeProcessingJob_status_check_0af6a985" CHECK ("status" IN ('pending', 'queued', 'processing', 'completed', 'failed', 'cancelled'));
ALTER TABLE "ResumeVersion" ADD CONSTRAINT "ResumeVersion_processingStatus_check_3c905f0b" CHECK ("processingStatus" IN ('pending', 'queued', 'processing', 'completed', 'failed', 'cancelled'));
ALTER TABLE "Roadmap" ADD CONSTRAINT "Roadmap_status_check_98161d82" CHECK ("status" IN ('active', 'completed', 'archived'));
ALTER TABLE "SkillAssessment" ADD CONSTRAINT "SkillAssessment_proficiency_check_e27f5db6" CHECK ("proficiency" IN ('beginner', 'intermediate', 'advanced', 'expert'));
ALTER TABLE "TaskProgress" ADD CONSTRAINT "TaskProgress_status_check_d5c45e3f" CHECK ("status" IN ('not_started', 'in_progress', 'completed', 'skipped'));
ALTER TABLE "UserPreference" ADD CONSTRAINT "UserPreference_interestedSkills_elem_not_null_baeb8aa7" CHECK (array_position("interestedSkills", NULL) IS NULL);
ALTER TABLE "UserPreference" ADD CONSTRAINT "UserPreference_preferredCities_elem_not_null_ad4ad741" CHECK (array_position("preferredCities", NULL) IS NULL);
ALTER TABLE "UserPreference" ADD CONSTRAINT "UserPreference_preferredCountries_elem_not_null_13023b00" CHECK (array_position("preferredCountries", NULL) IS NULL);
ALTER TABLE "UserPreference" ADD CONSTRAINT "UserPreference_preferredEmployment_check_54c01eb5" CHECK (array_remove("preferredEmployment", NULL) <@ '{"full_time","part_time","contract","internship","temporary"}');
ALTER TABLE "UserPreference" ADD CONSTRAINT "UserPreference_preferredEmployment_elem_not_null_55005cd6" CHECK (array_position("preferredEmployment", NULL) IS NULL);
ALTER TABLE "UserPreference" ADD CONSTRAINT "UserPreference_preferredRoles_elem_not_null_04999ed7" CHECK (array_position("preferredRoles", NULL) IS NULL);
ALTER TABLE "UserPreference" ADD CONSTRAINT "UserPreference_preferredWorkModes_check_8bcd2aa9" CHECK (array_remove("preferredWorkModes", NULL) <@ '{"remote","hybrid","onsite"}');
ALTER TABLE "UserPreference" ADD CONSTRAINT "UserPreference_preferredWorkModes_elem_not_null_fd88c7de" CHECK (array_position("preferredWorkModes", NULL) IS NULL);
ALTER TABLE "UserProfile" ADD CONSTRAINT "UserProfile_careerStage_check_936010d4" CHECK ("careerStage" IN ('student', 'recent_graduate', 'working_professional', 'career_switcher'));
ALTER TABLE "UserSkill" ADD CONSTRAINT "UserSkill_proficiency_check_e27f5db6" CHECK ("proficiency" IN ('beginner', 'intermediate', 'advanced', 'expert'));
ALTER TABLE "UserSkill" ADD CONSTRAINT "UserSkill_source_check_2affc2f3" CHECK ("source" IN ('declared', 'extracted', 'assessed', 'verified'));

-- CreateIndex
CREATE UNIQUE INDEX "User_clerkUserId_key" ON "User"("clerkUserId");

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "User_createdAt_idx_9575dbd7" ON "User"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "UserProfile_userId_key" ON "UserProfile"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "UserPreference_userId_key" ON "UserPreference"("userId");

-- CreateIndex
CREATE INDEX "Education_userId_startDate_idx_c8fb36a6" ON "Education"("userId", "startDate");

-- CreateIndex
CREATE INDEX "Education_userId_idx_a489d58a" ON "Education"("userId");

-- CreateIndex
CREATE INDEX "Experience_userId_startDate_idx_c8fb36a6" ON "Experience"("userId", "startDate");

-- CreateIndex
CREATE INDEX "Experience_userId_idx_a489d58a" ON "Experience"("userId");

-- CreateIndex
CREATE INDEX "Project_userId_createdAt_idx_f726f04a" ON "Project"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "Project_userId_idx_a489d58a" ON "Project"("userId");

-- CreateIndex
CREATE INDEX "SocialLink_userId_idx_a489d58a" ON "SocialLink"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "SocialLink_userId_label_key" ON "SocialLink"("userId", "label");

-- CreateIndex
CREATE INDEX "UserConsent_userId_purpose_recordedAt_idx_14cd5fb0" ON "UserConsent"("userId", "purpose", "recordedAt");

-- CreateIndex
CREATE INDEX "UserConsent_userId_idx_a489d58a" ON "UserConsent"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "SkillCategory_name_key" ON "SkillCategory"("name");

-- CreateIndex
CREATE UNIQUE INDEX "Skill_name_key" ON "Skill"("name");

-- CreateIndex
CREATE UNIQUE INDEX "Skill_normalized_key" ON "Skill"("normalized");

-- CreateIndex
CREATE INDEX "Skill_categoryId_idx_15c304f2" ON "Skill"("categoryId");

-- CreateIndex
CREATE UNIQUE INDEX "SkillAlias_alias_key" ON "SkillAlias"("alias");

-- CreateIndex
CREATE UNIQUE INDEX "SkillAlias_normalized_key" ON "SkillAlias"("normalized");

-- CreateIndex
CREATE INDEX "SkillAlias_skillId_idx_6e19993d" ON "SkillAlias"("skillId");

-- CreateIndex
CREATE INDEX "UserSkill_userId_isVerified_idx_24bf2180" ON "UserSkill"("userId", "isVerified");

-- CreateIndex
CREATE INDEX "UserSkill_skillId_idx_6e19993d" ON "UserSkill"("skillId");

-- CreateIndex
CREATE INDEX "UserSkill_userId_idx_a489d58a" ON "UserSkill"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "UserSkill_userId_skillId_source_key" ON "UserSkill"("userId", "skillId", "source");

-- CreateIndex
CREATE INDEX "SkillAssessment_userId_assessedAt_idx_d8bf10a9" ON "SkillAssessment"("userId", "assessedAt");

-- CreateIndex
CREATE INDEX "SkillAssessment_skillId_idx_6e19993d" ON "SkillAssessment"("skillId");

-- CreateIndex
CREATE INDEX "SkillAssessment_userId_idx_a489d58a" ON "SkillAssessment"("userId");

-- CreateIndex
CREATE INDEX "SkillEvidence_skillId_sourceType_idx_3aa6ce2e" ON "SkillEvidence"("skillId", "sourceType");

-- CreateIndex
CREATE INDEX "SkillEvidence_skillId_idx_6e19993d" ON "SkillEvidence"("skillId");

-- CreateIndex
CREATE UNIQUE INDEX "Resume_currentVersionId_key" ON "Resume"("currentVersionId");

-- CreateIndex
CREATE INDEX "Resume_userId_updatedAt_idx_42f5280d" ON "Resume"("userId", "updatedAt");

-- CreateIndex
CREATE INDEX "Resume_userId_idx_a489d58a" ON "Resume"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "ResumeVersion_objectKey_key" ON "ResumeVersion"("objectKey");

-- CreateIndex
CREATE INDEX "ResumeVersion_resumeId_uploadedAt_idx_7d918a79" ON "ResumeVersion"("resumeId", "uploadedAt");

-- CreateIndex
CREATE INDEX "ResumeVersion_resumeId_idx_679bbe5e" ON "ResumeVersion"("resumeId");

-- CreateIndex
CREATE UNIQUE INDEX "ResumeVersion_resumeId_version_key" ON "ResumeVersion"("resumeId", "version");

-- CreateIndex
CREATE UNIQUE INDEX "ResumeProcessingJob_queueJobId_key" ON "ResumeProcessingJob"("queueJobId");

-- CreateIndex
CREATE INDEX "ResumeProcessingJob_resumeId_createdAt_idx_34a3104c" ON "ResumeProcessingJob"("resumeId", "createdAt");

-- CreateIndex
CREATE INDEX "ResumeProcessingJob_status_createdAt_idx_58610442" ON "ResumeProcessingJob"("status", "createdAt");

-- CreateIndex
CREATE INDEX "ResumeProcessingJob_resumeId_idx_679bbe5e" ON "ResumeProcessingJob"("resumeId");

-- CreateIndex
CREATE INDEX "ResumeProcessingJob_versionId_idx_ef8aa804" ON "ResumeProcessingJob"("versionId");

-- CreateIndex
CREATE INDEX "ResumeSection_versionId_sortOrder_idx_350cdd16" ON "ResumeSection"("versionId", "sortOrder");

-- CreateIndex
CREATE INDEX "ResumeSection_versionId_idx_ef8aa804" ON "ResumeSection"("versionId");

-- CreateIndex
CREATE INDEX "ResumeExtractedEntity_versionId_entityType_idx_8d364dfb" ON "ResumeExtractedEntity"("versionId", "entityType");

-- CreateIndex
CREATE INDEX "ResumeExtractedEntity_versionId_idx_ef8aa804" ON "ResumeExtractedEntity"("versionId");

-- CreateIndex
CREATE INDEX "ResumeAnalysis_versionId_createdAt_idx_f41a8846" ON "ResumeAnalysis"("versionId", "createdAt");

-- CreateIndex
CREATE INDEX "ResumeAnalysis_versionId_idx_ef8aa804" ON "ResumeAnalysis"("versionId");

-- CreateIndex
CREATE UNIQUE INDEX "ResumeAnalysis_versionId_analysisVersion_key" ON "ResumeAnalysis"("versionId", "analysisVersion");

-- CreateIndex
CREATE INDEX "ResumeSkill_skillId_idx_6e19993d" ON "ResumeSkill"("skillId");

-- CreateIndex
CREATE INDEX "ResumeSkill_versionId_idx_ef8aa804" ON "ResumeSkill"("versionId");

-- CreateIndex
CREATE UNIQUE INDEX "ResumeSkill_versionId_skillId_key" ON "ResumeSkill"("versionId", "skillId");

-- CreateIndex
CREATE UNIQUE INDEX "Company_normalized_key" ON "Company"("normalized");

-- CreateIndex
CREATE UNIQUE INDEX "JobSource_name_key" ON "JobSource"("name");

-- CreateIndex
CREATE INDEX "JobSourceIngestion_jobId_idx_623c8f77" ON "JobSourceIngestion"("jobId");

-- CreateIndex
CREATE INDEX "JobSourceIngestion_sourceId_idx_d92a2571" ON "JobSourceIngestion"("sourceId");

-- CreateIndex
CREATE UNIQUE INDEX "JobSourceIngestion_sourceId_externalId_key" ON "JobSourceIngestion"("sourceId", "externalId");

-- CreateIndex
CREATE INDEX "JobIngestionRun_sourceId_createdAt_idx_aea80727" ON "JobIngestionRun"("sourceId", "createdAt");

-- CreateIndex
CREATE INDEX "JobIngestionRun_sourceId_idx_d92a2571" ON "JobIngestionRun"("sourceId");

-- CreateIndex
CREATE INDEX "Job_status_publishedAt_idx_4d4b1960" ON "Job"("status", "publishedAt");

-- CreateIndex
CREATE INDEX "Job_companyId_idx_33acc5ed" ON "Job"("companyId");

-- CreateIndex
CREATE INDEX "Job_location_arrangement_idx_85029824" ON "Job"("location", "arrangement");

-- CreateIndex
CREATE INDEX "Job_sourceId_idx_d92a2571" ON "Job"("sourceId");

-- CreateIndex
CREATE UNIQUE INDEX "Job_sourceId_sourceExternalId_key" ON "Job"("sourceId", "sourceExternalId");

-- CreateIndex
CREATE INDEX "JobSkill_jobId_idx_623c8f77" ON "JobSkill"("jobId");

-- CreateIndex
CREATE INDEX "JobSkill_skillId_idx_6e19993d" ON "JobSkill"("skillId");

-- CreateIndex
CREATE UNIQUE INDEX "JobSkill_jobId_skillId_key" ON "JobSkill"("jobId", "skillId");

-- CreateIndex
CREATE INDEX "JobLocation_country_city_idx_6f76870d" ON "JobLocation"("country", "city");

-- CreateIndex
CREATE INDEX "JobLocation_jobId_idx_623c8f77" ON "JobLocation"("jobId");

-- CreateIndex
CREATE INDEX "JobMatch_userId_totalScore_idx_49abcbe0" ON "JobMatch"("userId", "totalScore");

-- CreateIndex
CREATE INDEX "JobMatch_jobId_idx_623c8f77" ON "JobMatch"("jobId");

-- CreateIndex
CREATE INDEX "JobMatch_userId_idx_a489d58a" ON "JobMatch"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "JobMatch_userId_jobId_algorithmVersion_key" ON "JobMatch"("userId", "jobId", "algorithmVersion");

-- CreateIndex
CREATE UNIQUE INDEX "MatchExplanation_matchId_key" ON "MatchExplanation"("matchId");

-- CreateIndex
CREATE INDEX "SavedJob_userId_createdAt_idx_f726f04a" ON "SavedJob"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "SavedJob_jobId_idx_623c8f77" ON "SavedJob"("jobId");

-- CreateIndex
CREATE INDEX "SavedJob_userId_idx_a489d58a" ON "SavedJob"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "SavedJob_userId_jobId_key" ON "SavedJob"("userId", "jobId");

-- CreateIndex
CREATE INDEX "Application_userId_status_updatedAt_idx_ed357f79" ON "Application"("userId", "status", "updatedAt");

-- CreateIndex
CREATE INDEX "Application_jobId_idx_623c8f77" ON "Application"("jobId");

-- CreateIndex
CREATE INDEX "Application_userId_idx_a489d58a" ON "Application"("userId");

-- CreateIndex
CREATE INDEX "ApplicationEvent_applicationId_occurredAt_idx_cd9d21fa" ON "ApplicationEvent"("applicationId", "occurredAt");

-- CreateIndex
CREATE INDEX "ApplicationEvent_applicationId_idx_8158f91a" ON "ApplicationEvent"("applicationId");

-- CreateIndex
CREATE INDEX "ApplicationNote_applicationId_createdAt_idx_9384a092" ON "ApplicationNote"("applicationId", "createdAt");

-- CreateIndex
CREATE INDEX "ApplicationNote_applicationId_idx_8158f91a" ON "ApplicationNote"("applicationId");

-- CreateIndex
CREATE UNIQUE INDEX "InterviewSession_livekitRoom_key" ON "InterviewSession"("livekitRoom");

-- CreateIndex
CREATE INDEX "InterviewSession_userId_createdAt_idx_f726f04a" ON "InterviewSession"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "InterviewSession_jobId_idx_623c8f77" ON "InterviewSession"("jobId");

-- CreateIndex
CREATE INDEX "InterviewSession_userId_idx_a489d58a" ON "InterviewSession"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "InterviewConfiguration_sessionId_key" ON "InterviewConfiguration"("sessionId");

-- CreateIndex
CREATE INDEX "InterviewQuestion_sessionId_idx_29f415d4" ON "InterviewQuestion"("sessionId");

-- CreateIndex
CREATE UNIQUE INDEX "InterviewQuestion_sessionId_sequence_key" ON "InterviewQuestion"("sessionId", "sequence");

-- CreateIndex
CREATE INDEX "InterviewResponse_questionId_submittedAt_idx_a342a175" ON "InterviewResponse"("questionId", "submittedAt");

-- CreateIndex
CREATE INDEX "InterviewResponse_questionId_idx_fdb42076" ON "InterviewResponse"("questionId");

-- CreateIndex
CREATE INDEX "InterviewTranscript_sessionId_idx_29f415d4" ON "InterviewTranscript"("sessionId");

-- CreateIndex
CREATE UNIQUE INDEX "InterviewTranscript_sessionId_sequence_key" ON "InterviewTranscript"("sessionId", "sequence");

-- CreateIndex
CREATE INDEX "InterviewEvaluation_sessionId_idx_29f415d4" ON "InterviewEvaluation"("sessionId");

-- CreateIndex
CREATE UNIQUE INDEX "InterviewEvaluation_sessionId_dimension_rubricVersion_key" ON "InterviewEvaluation"("sessionId", "dimension", "rubricVersion");

-- CreateIndex
CREATE UNIQUE INDEX "InterviewReport_sessionId_key" ON "InterviewReport"("sessionId");

-- CreateIndex
CREATE INDEX "Roadmap_userId_status_idx_e4a128ba" ON "Roadmap"("userId", "status");

-- CreateIndex
CREATE INDEX "Roadmap_userId_idx_a489d58a" ON "Roadmap"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "Roadmap_userId_version_key" ON "Roadmap"("userId", "version");

-- CreateIndex
CREATE INDEX "RoadmapMilestone_roadmapId_sortOrder_idx_46bba5cc" ON "RoadmapMilestone"("roadmapId", "sortOrder");

-- CreateIndex
CREATE INDEX "RoadmapMilestone_roadmapId_idx_be7128ae" ON "RoadmapMilestone"("roadmapId");

-- CreateIndex
CREATE INDEX "RoadmapTask_milestoneId_idx_f1dac854" ON "RoadmapTask"("milestoneId");

-- CreateIndex
CREATE UNIQUE INDEX "TaskProgress_taskId_key" ON "TaskProgress"("taskId");

-- CreateIndex
CREATE INDEX "RoadmapRecommendation_jobId_idx_623c8f77" ON "RoadmapRecommendation"("jobId");

-- CreateIndex
CREATE INDEX "RoadmapRecommendation_roadmapId_idx_be7128ae" ON "RoadmapRecommendation"("roadmapId");

-- CreateIndex
CREATE INDEX "LLMRequest_feature_createdAt_idx_9805c3ce" ON "LLMRequest"("feature", "createdAt");

-- CreateIndex
CREATE INDEX "LLMRequest_provider_model_createdAt_idx_9968c33b" ON "LLMRequest"("provider", "model", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "AIUsageRecord_requestId_key" ON "AIUsageRecord"("requestId");

-- CreateIndex
CREATE INDEX "AIUsageRecord_provider_recordedAt_idx_d3a189c0" ON "AIUsageRecord"("provider", "recordedAt");

-- CreateIndex
CREATE INDEX "EmbeddingRecord_userId_createdAt_idx_f726f04a" ON "EmbeddingRecord"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "EmbeddingRecord_userId_idx_a489d58a" ON "EmbeddingRecord"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "EmbeddingRecord_sourceType_sourceId_model_key" ON "EmbeddingRecord"("sourceType", "sourceId", "model");

-- CreateIndex
CREATE UNIQUE INDEX "ModelConfiguration_feature_key" ON "ModelConfiguration"("feature");

-- CreateIndex
CREATE UNIQUE INDEX "ProcessingJob_queueJobId_key" ON "ProcessingJob"("queueJobId");

-- CreateIndex
CREATE INDEX "ProcessingJob_queue_status_createdAt_idx_90748507" ON "ProcessingJob"("queue", "status", "createdAt");

-- CreateIndex
CREATE INDEX "AuditLog_userId_createdAt_idx_f726f04a" ON "AuditLog"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "AuditLog_resource_resourceId_idx_d779a931" ON "AuditLog"("resource", "resourceId");

-- CreateIndex
CREATE INDEX "AuditLog_userId_idx_a489d58a" ON "AuditLog"("userId");

-- CreateIndex
CREATE INDEX "Notification_userId_readAt_createdAt_idx_9b6c3810" ON "Notification"("userId", "readAt", "createdAt");

-- CreateIndex
CREATE INDEX "Notification_userId_idx_a489d58a" ON "Notification"("userId");

-- AddForeignKey
ALTER TABLE "UserProfile" ADD CONSTRAINT "UserProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserPreference" ADD CONSTRAINT "UserPreference_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Education" ADD CONSTRAINT "Education_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Experience" ADD CONSTRAINT "Experience_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Project" ADD CONSTRAINT "Project_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SocialLink" ADD CONSTRAINT "SocialLink_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserConsent" ADD CONSTRAINT "UserConsent_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Skill" ADD CONSTRAINT "Skill_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "SkillCategory"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SkillAlias" ADD CONSTRAINT "SkillAlias_skillId_fkey" FOREIGN KEY ("skillId") REFERENCES "Skill"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserSkill" ADD CONSTRAINT "UserSkill_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserSkill" ADD CONSTRAINT "UserSkill_skillId_fkey" FOREIGN KEY ("skillId") REFERENCES "Skill"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SkillAssessment" ADD CONSTRAINT "SkillAssessment_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SkillAssessment" ADD CONSTRAINT "SkillAssessment_skillId_fkey" FOREIGN KEY ("skillId") REFERENCES "Skill"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SkillEvidence" ADD CONSTRAINT "SkillEvidence_skillId_fkey" FOREIGN KEY ("skillId") REFERENCES "Skill"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Resume" ADD CONSTRAINT "Resume_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Resume" ADD CONSTRAINT "Resume_currentVersionId_fkey" FOREIGN KEY ("currentVersionId") REFERENCES "ResumeVersion"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ResumeVersion" ADD CONSTRAINT "ResumeVersion_resumeId_fkey" FOREIGN KEY ("resumeId") REFERENCES "Resume"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ResumeProcessingJob" ADD CONSTRAINT "ResumeProcessingJob_resumeId_fkey" FOREIGN KEY ("resumeId") REFERENCES "Resume"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ResumeProcessingJob" ADD CONSTRAINT "ResumeProcessingJob_versionId_fkey" FOREIGN KEY ("versionId") REFERENCES "ResumeVersion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ResumeSection" ADD CONSTRAINT "ResumeSection_versionId_fkey" FOREIGN KEY ("versionId") REFERENCES "ResumeVersion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ResumeExtractedEntity" ADD CONSTRAINT "ResumeExtractedEntity_versionId_fkey" FOREIGN KEY ("versionId") REFERENCES "ResumeVersion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ResumeAnalysis" ADD CONSTRAINT "ResumeAnalysis_versionId_fkey" FOREIGN KEY ("versionId") REFERENCES "ResumeVersion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ResumeSkill" ADD CONSTRAINT "ResumeSkill_versionId_fkey" FOREIGN KEY ("versionId") REFERENCES "ResumeVersion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ResumeSkill" ADD CONSTRAINT "ResumeSkill_skillId_fkey" FOREIGN KEY ("skillId") REFERENCES "Skill"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JobSourceIngestion" ADD CONSTRAINT "JobSourceIngestion_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "JobSource"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JobSourceIngestion" ADD CONSTRAINT "JobSourceIngestion_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "Job"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JobIngestionRun" ADD CONSTRAINT "JobIngestionRun_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "JobSource"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Job" ADD CONSTRAINT "Job_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Job" ADD CONSTRAINT "Job_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "JobSource"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JobSkill" ADD CONSTRAINT "JobSkill_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "Job"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JobSkill" ADD CONSTRAINT "JobSkill_skillId_fkey" FOREIGN KEY ("skillId") REFERENCES "Skill"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JobLocation" ADD CONSTRAINT "JobLocation_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "Job"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JobMatch" ADD CONSTRAINT "JobMatch_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JobMatch" ADD CONSTRAINT "JobMatch_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "Job"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MatchExplanation" ADD CONSTRAINT "MatchExplanation_matchId_fkey" FOREIGN KEY ("matchId") REFERENCES "JobMatch"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SavedJob" ADD CONSTRAINT "SavedJob_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SavedJob" ADD CONSTRAINT "SavedJob_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "Job"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Application" ADD CONSTRAINT "Application_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Application" ADD CONSTRAINT "Application_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "Job"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ApplicationEvent" ADD CONSTRAINT "ApplicationEvent_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "Application"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ApplicationNote" ADD CONSTRAINT "ApplicationNote_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "Application"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InterviewSession" ADD CONSTRAINT "InterviewSession_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InterviewSession" ADD CONSTRAINT "InterviewSession_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "Job"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InterviewConfiguration" ADD CONSTRAINT "InterviewConfiguration_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "InterviewSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InterviewQuestion" ADD CONSTRAINT "InterviewQuestion_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "InterviewSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InterviewResponse" ADD CONSTRAINT "InterviewResponse_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "InterviewQuestion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InterviewTranscript" ADD CONSTRAINT "InterviewTranscript_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "InterviewSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InterviewEvaluation" ADD CONSTRAINT "InterviewEvaluation_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "InterviewSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InterviewReport" ADD CONSTRAINT "InterviewReport_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "InterviewSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Roadmap" ADD CONSTRAINT "Roadmap_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RoadmapMilestone" ADD CONSTRAINT "RoadmapMilestone_roadmapId_fkey" FOREIGN KEY ("roadmapId") REFERENCES "Roadmap"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RoadmapTask" ADD CONSTRAINT "RoadmapTask_milestoneId_fkey" FOREIGN KEY ("milestoneId") REFERENCES "RoadmapMilestone"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TaskProgress" ADD CONSTRAINT "TaskProgress_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "RoadmapTask"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RoadmapRecommendation" ADD CONSTRAINT "RoadmapRecommendation_roadmapId_fkey" FOREIGN KEY ("roadmapId") REFERENCES "Roadmap"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RoadmapRecommendation" ADD CONSTRAINT "RoadmapRecommendation_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "Job"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AIUsageRecord" ADD CONSTRAINT "AIUsageRecord_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "LLMRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmbeddingRecord" ADD CONSTRAINT "EmbeddingRecord_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Engineering Lab & Real-World Software Engineering Interview Platform

CREATE TYPE "EngineeringCategory" AS ENUM (
  'DEBUGGING',
  'CODE_UNDERSTANDING',
  'REFACTORING',
  'PERFORMANCE',
  'TESTING',
  'SECURITY',
  'ARCHITECTURE'
);

CREATE TYPE "EngineeringChallengeStatus" AS ENUM (
  'DRAFT',
  'REVIEW',
  'APPROVED',
  'PUBLISHED',
  'ARCHIVED'
);

CREATE TYPE "EngineeringSourceType" AS ENUM (
  'GITHUB',
  'SWE_BENCH',
  'BUGSINPY',
  'CUSTOM'
);

CREATE TYPE "EngineeringAiPolicy" AS ENUM (
  'DISABLED',
  'ASSISTED',
  'AGENT_ALLOWED'
);

CREATE TYPE "EngineeringSessionStatus" AS ENUM (
  'CREATED',
  'ACTIVE',
  'SUBMITTED',
  'EVALUATED',
  'TERMINATED'
);

CREATE TYPE "EngineeringExecutionStatus" AS ENUM (
  'QUEUED',
  'RUNNING',
  'COMPLETED',
  'FAILED',
  'TIMEOUT',
  'DISABLED'
);

CREATE TYPE "EngineeringInterviewFormat" AS ENUM (
  'BUG_FIX',
  'FEATURE_DEV',
  'CODE_REVIEW',
  'PRODUCTION_INCIDENT',
  'ARCHITECTURE',
  'LEGACY_CODE',
  'AI_PAIR'
);

CREATE TABLE "EngineeringChallenge" (
  "id" UUID NOT NULL,
  "slug" VARCHAR(120) NOT NULL,
  "title" VARCHAR(200) NOT NULL,
  "description" TEXT NOT NULL,
  "category" "EngineeringCategory" NOT NULL,
  "difficulty" "ProblemDifficulty" NOT NULL DEFAULT 'CORE',
  "language" VARCHAR(40) NOT NULL,
  "estimatedMinutes" INTEGER NOT NULL DEFAULT 45,
  "skillsTested" JSONB NOT NULL DEFAULT '[]',
  "sourceType" "EngineeringSourceType" NOT NULL DEFAULT 'CUSTOM',
  "status" "EngineeringChallengeStatus" NOT NULL DEFAULT 'DRAFT',
  "aiPolicy" "EngineeringAiPolicy" NOT NULL DEFAULT 'ASSISTED',
  "timeLimitSeconds" INTEGER NOT NULL DEFAULT 15,
  "memoryLimitMb" INTEGER NOT NULL DEFAULT 512,
  "setupInstructions" TEXT NOT NULL,
  "taskInstructions" TEXT NOT NULL,
  "evaluationCriteriaJson" JSONB NOT NULL DEFAULT '[]',
  "rubricJson" JSONB NOT NULL DEFAULT '{}',
  "createdById" UUID,
  "approvedById" UUID,
  "publishedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "EngineeringChallenge_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "EngineeringChallenge_slug_key" ON "EngineeringChallenge"("slug");
CREATE INDEX "EngineeringChallenge_status_category_difficulty_idx" ON "EngineeringChallenge"("status", "category", "difficulty");
CREATE INDEX "EngineeringChallenge_sourceType_status_idx" ON "EngineeringChallenge"("sourceType", "status");
CREATE INDEX "EngineeringChallenge_createdAt_idx" ON "EngineeringChallenge"("createdAt");

CREATE TABLE "EngineeringRepository" (
  "id" UUID NOT NULL,
  "challengeId" UUID NOT NULL,
  "sourceType" "EngineeringSourceType" NOT NULL,
  "sourceUrl" VARCHAR(1024),
  "owner" VARCHAR(120),
  "repoName" VARCHAR(160),
  "licenseId" VARCHAR(80),
  "attribution" VARCHAR(500),
  "commitSha" VARCHAR(64),
  "baseCommitSha" VARCHAR(64),
  "datasetId" VARCHAR(160),
  "importerUserId" UUID,
  "validationStatus" VARCHAR(40) NOT NULL DEFAULT 'PENDING',
  "storageRef" VARCHAR(512),
  "metadataJson" JSONB NOT NULL DEFAULT '{}',
  "importedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "EngineeringRepository_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "EngineeringRepository_challengeId_fkey" FOREIGN KEY ("challengeId") REFERENCES "EngineeringChallenge"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "EngineeringRepository_challengeId_key" ON "EngineeringRepository"("challengeId");
CREATE INDEX "EngineeringRepository_sourceType_validationStatus_idx" ON "EngineeringRepository"("sourceType", "validationStatus");
CREATE INDEX "EngineeringRepository_commitSha_idx" ON "EngineeringRepository"("commitSha");

CREATE TABLE "EngineeringChallengeVersion" (
  "id" UUID NOT NULL,
  "challengeId" UUID NOT NULL,
  "versionNumber" INTEGER NOT NULL DEFAULT 1,
  "baselineFilesJson" JSONB NOT NULL DEFAULT '[]',
  "publicTestsJson" JSONB NOT NULL DEFAULT '[]',
  "hiddenTestsJson" JSONB NOT NULL DEFAULT '[]',
  "referencePatch" TEXT,
  "baselineBuildStatus" VARCHAR(40) NOT NULL DEFAULT 'UNVERIFIED',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "EngineeringChallengeVersion_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "EngineeringChallengeVersion_challengeId_fkey" FOREIGN KEY ("challengeId") REFERENCES "EngineeringChallenge"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "EngineeringChallengeVersion_challengeId_versionNumber_key" ON "EngineeringChallengeVersion"("challengeId", "versionNumber");
CREATE INDEX "EngineeringChallengeVersion_challengeId_createdAt_idx" ON "EngineeringChallengeVersion"("challengeId", "createdAt");

CREATE TABLE "EngineeringRepositoryImportJob" (
  "id" UUID NOT NULL,
  "sourceType" "EngineeringSourceType" NOT NULL,
  "sourceUrl" VARCHAR(1024),
  "commitSha" VARCHAR(64),
  "status" VARCHAR(32) NOT NULL DEFAULT 'PENDING',
  "requestedById" UUID NOT NULL,
  "validationLog" TEXT,
  "errorMessage" TEXT,
  "metadataJson" JSONB NOT NULL DEFAULT '{}',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "completedAt" TIMESTAMP(3),

  CONSTRAINT "EngineeringRepositoryImportJob_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "EngineeringRepositoryImportJob_requestedById_createdAt_idx" ON "EngineeringRepositoryImportJob"("requestedById", "createdAt");
CREATE INDEX "EngineeringRepositoryImportJob_status_createdAt_idx" ON "EngineeringRepositoryImportJob"("status", "createdAt");

CREATE TABLE "EngineeringSession" (
  "id" UUID NOT NULL,
  "challengeId" UUID NOT NULL,
  "userId" UUID NOT NULL,
  "status" "EngineeringSessionStatus" NOT NULL DEFAULT 'ACTIVE',
  "activeFilePath" VARCHAR(300),
  "filesJson" JSONB NOT NULL DEFAULT '[]',
  "gitDiffText" TEXT,
  "technicalExplanation" TEXT,
  "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "lastSavedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "submittedAt" TIMESTAMP(3),
  "terminatedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "EngineeringSession_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "EngineeringSession_challengeId_fkey" FOREIGN KEY ("challengeId") REFERENCES "EngineeringChallenge"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "EngineeringSession_userId_status_updatedAt_idx" ON "EngineeringSession"("userId", "status", "updatedAt");
CREATE INDEX "EngineeringSession_challengeId_userId_idx" ON "EngineeringSession"("challengeId", "userId");

CREATE TABLE "EngineeringSessionSnapshot" (
  "id" UUID NOT NULL,
  "sessionId" UUID NOT NULL,
  "label" VARCHAR(120) NOT NULL,
  "filesJson" JSONB NOT NULL DEFAULT '[]',
  "diffSummary" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "EngineeringSessionSnapshot_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "EngineeringSessionSnapshot_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "EngineeringSession"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "EngineeringSessionSnapshot_sessionId_createdAt_idx" ON "EngineeringSessionSnapshot"("sessionId", "createdAt");

CREATE TABLE "EngineeringExecution" (
  "id" UUID NOT NULL,
  "sessionId" UUID NOT NULL,
  "userId" UUID NOT NULL,
  "kind" VARCHAR(32) NOT NULL DEFAULT 'PUBLIC_TESTS',
  "status" "EngineeringExecutionStatus" NOT NULL DEFAULT 'QUEUED',
  "sandboxProvider" VARCHAR(40) NOT NULL DEFAULT 'none',
  "exitCode" INTEGER,
  "durationMs" INTEGER,
  "memoryKb" INTEGER,
  "stdoutLog" TEXT,
  "stderrLog" TEXT,
  "testResultsJson" JSONB NOT NULL DEFAULT '[]',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "completedAt" TIMESTAMP(3),

  CONSTRAINT "EngineeringExecution_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "EngineeringExecution_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "EngineeringSession"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "EngineeringExecution_sessionId_createdAt_idx" ON "EngineeringExecution"("sessionId", "createdAt");
CREATE INDEX "EngineeringExecution_userId_createdAt_idx" ON "EngineeringExecution"("userId", "createdAt");

CREATE TABLE "EngineeringEvaluation" (
  "id" UUID NOT NULL,
  "sessionId" UUID NOT NULL,
  "userId" UUID NOT NULL,
  "challengeId" UUID NOT NULL,
  "totalScore" INTEGER NOT NULL DEFAULT 0,
  "passedPublicTests" INTEGER NOT NULL DEFAULT 0,
  "totalPublicTests" INTEGER NOT NULL DEFAULT 0,
  "passedHiddenTests" INTEGER NOT NULL DEFAULT 0,
  "totalHiddenTests" INTEGER NOT NULL DEFAULT 0,
  "rubricBreakdownJson" JSONB NOT NULL DEFAULT '{}',
  "feedbackSummary" TEXT NOT NULL,
  "aiUsageSummaryJson" JSONB NOT NULL DEFAULT '{}',
  "evaluatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "EngineeringEvaluation_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "EngineeringEvaluation_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "EngineeringSession"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "EngineeringEvaluation_challengeId_fkey" FOREIGN KEY ("challengeId") REFERENCES "EngineeringChallenge"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "EngineeringEvaluation_sessionId_key" ON "EngineeringEvaluation"("sessionId");
CREATE INDEX "EngineeringEvaluation_userId_evaluatedAt_idx" ON "EngineeringEvaluation"("userId", "evaluatedAt");
CREATE INDEX "EngineeringEvaluation_challengeId_totalScore_idx" ON "EngineeringEvaluation"("challengeId", "totalScore");

CREATE TABLE "EngineeringAiLog" (
  "id" UUID NOT NULL,
  "sessionId" UUID,
  "userId" UUID NOT NULL,
  "challengeId" UUID,
  "mode" VARCHAR(32) NOT NULL,
  "model" VARCHAR(120) NOT NULL,
  "promptSummary" TEXT NOT NULL,
  "responseText" TEXT NOT NULL,
  "changedFilesJson" JSONB NOT NULL DEFAULT '[]',
  "accepted" BOOLEAN,
  "promptTokens" INTEGER,
  "completionTokens" INTEGER,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "EngineeringAiLog_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "EngineeringAiLog_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "EngineeringSession"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX "EngineeringAiLog_userId_createdAt_idx" ON "EngineeringAiLog"("userId", "createdAt");
CREATE INDEX "EngineeringAiLog_sessionId_createdAt_idx" ON "EngineeringAiLog"("sessionId", "createdAt");

CREATE TABLE "EngineeringInterview" (
  "id" UUID NOT NULL,
  "title" VARCHAR(200) NOT NULL,
  "format" "EngineeringInterviewFormat" NOT NULL,
  "challengeId" UUID NOT NULL,
  "candidateUserId" UUID NOT NULL,
  "interviewerUserId" UUID,
  "durationMinutes" INTEGER NOT NULL DEFAULT 45,
  "aiPolicy" "EngineeringAiPolicy" NOT NULL DEFAULT 'ASSISTED',
  "checklistJson" JSONB NOT NULL DEFAULT '[]',
  "status" VARCHAR(32) NOT NULL DEFAULT 'SCHEDULED',
  "startedAt" TIMESTAMP(3),
  "submittedAt" TIMESTAMP(3),
  "reportJson" JSONB NOT NULL DEFAULT '{}',
  "score" INTEGER,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "EngineeringInterview_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "EngineeringInterview_challengeId_fkey" FOREIGN KEY ("challengeId") REFERENCES "EngineeringChallenge"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "EngineeringInterview_candidateUserId_status_idx" ON "EngineeringInterview"("candidateUserId", "status");
CREATE INDEX "EngineeringInterview_challengeId_createdAt_idx" ON "EngineeringInterview"("challengeId", "createdAt");

CREATE TABLE "EngineeringSystemDesignLab" (
  "id" UUID NOT NULL,
  "userId" UUID NOT NULL,
  "topicSlug" VARCHAR(100) NOT NULL,
  "title" VARCHAR(200) NOT NULL,
  "functionalReqsJson" JSONB NOT NULL DEFAULT '[]',
  "nonFunctionalReqsJson" JSONB NOT NULL DEFAULT '[]',
  "apiContractsJson" JSONB NOT NULL DEFAULT '[]',
  "schemaDesignJson" JSONB NOT NULL DEFAULT '[]',
  "componentsJson" JSONB NOT NULL DEFAULT '[]',
  "dataFlowJson" JSONB NOT NULL DEFAULT '[]',
  "scalingStrategy" TEXT,
  "failureHandling" TEXT,
  "securityNotes" TEXT,
  "tradeoffs" TEXT,
  "diagramJson" JSONB NOT NULL DEFAULT '{}',
  "rubricScoreJson" JSONB NOT NULL DEFAULT '{}',
  "totalScore" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "EngineeringSystemDesignLab_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "EngineeringSystemDesignLab_userId_topicSlug_idx" ON "EngineeringSystemDesignLab"("userId", "topicSlug");

CREATE TABLE "EngineeringChallengeReview" (
  "id" UUID NOT NULL,
  "challengeId" UUID NOT NULL,
  "reviewerId" UUID NOT NULL,
  "decision" VARCHAR(32) NOT NULL,
  "notes" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "EngineeringChallengeReview_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "EngineeringChallengeReview_challengeId_fkey" FOREIGN KEY ("challengeId") REFERENCES "EngineeringChallenge"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "EngineeringChallengeReview_challengeId_createdAt_idx" ON "EngineeringChallengeReview"("challengeId", "createdAt");

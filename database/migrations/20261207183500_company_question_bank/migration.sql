-- Company-Wise Interview Question Bank

CREATE TYPE "CompanyQuestionCategory" AS ENUM (
  'DSA_ALGORITHMS',
  'CODING_PROBLEMS',
  'DEBUGGING',
  'CODE_REVIEW',
  'CODE_OPTIMIZATION',
  'OOP',
  'OPERATING_SYSTEMS',
  'DBMS',
  'COMPUTER_NETWORKS',
  'SYSTEM_DESIGN',
  'LOW_LEVEL_DESIGN',
  'HIGH_LEVEL_DESIGN',
  'MACHINE_LEARNING',
  'AI_ENGINEERING',
  'CYBERSECURITY',
  'REAL_WORLD_ENGINEERING',
  'PROJECT_BASED_INTERVIEW',
  'BEHAVIORAL_HR'
);

CREATE TYPE "CompanyQuestionSourceType" AS ENUM (
  'ADMIN_CREATED',
  'LEETCODE_AUTHORIZED',
  'GEEKSFORGEEKS_EXPERIENCE',
  'PUBLIC_CANDIDATE_REPORT',
  'GITHUB_PREP_REPO',
  'EXTERNAL_DATASET'
);

CREATE TYPE "CompanyVerificationStatus" AS ENUM (
  'UNVERIFIED',
  'CANDIDATE_REPORTED',
  'SOURCE_VERIFIED',
  'ADMIN_REVIEWED',
  'OUTDATED',
  'DISPUTED'
);

CREATE TYPE "CompanyInterviewType" AS ENUM (
  'FULL_TIME',
  'INTERNSHIP'
);

CREATE TYPE "CompanyCampusType" AS ENUM (
  'ON_CAMPUS',
  'OFF_CAMPUS'
);

CREATE TYPE "CompanyExperienceLevel" AS ENUM (
  'INTERN',
  'ENTRY',
  'MID',
  'SENIOR',
  'STAFF'
);

CREATE TABLE "Company" (
  "id" UUID NOT NULL,
  "slug" VARCHAR(80) NOT NULL,
  "name" VARCHAR(120) NOT NULL,
  "industry" VARCHAR(80) NOT NULL DEFAULT 'Technology',
  "headquarters" VARCHAR(120),
  "description" TEXT NOT NULL,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "Company_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Company_slug_key" ON "Company"("slug");
CREATE UNIQUE INDEX "Company_name_key" ON "Company"("name");
CREATE INDEX "Company_isActive_name_idx" ON "Company"("isActive", "name");

CREATE TABLE "CompanyQuestion" (
  "id" UUID NOT NULL,
  "companyId" UUID NOT NULL,
  "linkedProblemId" UUID,
  "linkedEngineeringChallengeId" UUID,
  "jobRole" VARCHAR(120) NOT NULL,
  "experienceLevel" "CompanyExperienceLevel" NOT NULL DEFAULT 'ENTRY',
  "interviewType" "CompanyInterviewType" NOT NULL DEFAULT 'FULL_TIME',
  "campusType" "CompanyCampusType" NOT NULL DEFAULT 'OFF_CAMPUS',
  "interviewYear" INTEGER NOT NULL DEFAULT 2025,
  "roundNumber" INTEGER NOT NULL DEFAULT 1,
  "roundType" VARCHAR(80) NOT NULL,
  "category" "CompanyQuestionCategory" NOT NULL,
  "difficulty" "ProblemDifficulty" NOT NULL DEFAULT 'CORE',
  "title" VARCHAR(220) NOT NULL,
  "questionStatement" TEXT NOT NULL,
  "constraintsText" TEXT,
  "examplesJson" JSONB NOT NULL DEFAULT '[]',
  "expectedSkillsJson" JSONB NOT NULL DEFAULT '[]',
  "sourceUrl" VARCHAR(1024),
  "sourceType" "CompanyQuestionSourceType" NOT NULL DEFAULT 'ADMIN_CREATED',
  "attribution" VARCHAR(400),
  "verificationStatus" "CompanyVerificationStatus" NOT NULL DEFAULT 'UNVERIFIED',
  "lastVerifiedAt" TIMESTAMP(3),
  "isPublished" BOOLEAN NOT NULL DEFAULT false,
  "contentHash" VARCHAR(64) NOT NULL,
  "createdById" UUID,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "CompanyQuestion_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "CompanyQuestion_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "CompanyQuestion_companyId_contentHash_key" ON "CompanyQuestion"("companyId", "contentHash");
CREATE INDEX "CompanyQuestion_companyId_isPublished_category_difficulty_idx" ON "CompanyQuestion"("companyId", "isPublished", "category", "difficulty");
CREATE INDEX "CompanyQuestion_verificationStatus_isPublished_idx" ON "CompanyQuestion"("verificationStatus", "isPublished");
CREATE INDEX "CompanyQuestion_interviewYear_roundNumber_idx" ON "CompanyQuestion"("interviewYear", "roundNumber");
CREATE INDEX "CompanyQuestion_linkedProblemId_idx" ON "CompanyQuestion"("linkedProblemId");
CREATE INDEX "CompanyQuestion_linkedEngineeringChallengeId_idx" ON "CompanyQuestion"("linkedEngineeringChallengeId");

CREATE TABLE "CompanyQuestionVerification" (
  "id" UUID NOT NULL,
  "questionId" UUID NOT NULL,
  "reviewerId" UUID NOT NULL,
  "previousStatus" "CompanyVerificationStatus" NOT NULL,
  "newStatus" "CompanyVerificationStatus" NOT NULL,
  "notes" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "CompanyQuestionVerification_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "CompanyQuestionVerification_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "CompanyQuestion"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "CompanyQuestionVerification_questionId_createdAt_idx" ON "CompanyQuestionVerification"("questionId", "createdAt");

CREATE TABLE "CompanyQuestionBookmark" (
  "id" UUID NOT NULL,
  "userId" UUID NOT NULL,
  "questionId" UUID NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "CompanyQuestionBookmark_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "CompanyQuestionBookmark_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "CompanyQuestion"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "CompanyQuestionBookmark_userId_questionId_key" ON "CompanyQuestionBookmark"("userId", "questionId");
CREATE INDEX "CompanyQuestionBookmark_userId_createdAt_idx" ON "CompanyQuestionBookmark"("userId", "createdAt");

CREATE TABLE "CompanyQuestionProgress" (
  "id" UUID NOT NULL,
  "userId" UUID NOT NULL,
  "companyId" UUID NOT NULL,
  "questionId" UUID NOT NULL,
  "status" VARCHAR(24) NOT NULL DEFAULT 'TODO',
  "notes" TEXT,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "CompanyQuestionProgress_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "CompanyQuestionProgress_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "CompanyQuestion"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "CompanyQuestionProgress_userId_questionId_key" ON "CompanyQuestionProgress"("userId", "questionId");
CREATE INDEX "CompanyQuestionProgress_userId_companyId_status_idx" ON "CompanyQuestionProgress"("userId", "companyId", "status");

CREATE TABLE "CompanyMockSimulation" (
  "id" UUID NOT NULL,
  "userId" UUID NOT NULL,
  "companyId" UUID NOT NULL,
  "title" VARCHAR(200) NOT NULL,
  "roundSequenceJson" JSONB NOT NULL DEFAULT '[]',
  "currentRoundIndex" INTEGER NOT NULL DEFAULT 0,
  "status" VARCHAR(24) NOT NULL DEFAULT 'ACTIVE',
  "score" INTEGER,
  "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "completedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "CompanyMockSimulation_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "CompanyMockSimulation_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "CompanyMockSimulation_userId_companyId_status_idx" ON "CompanyMockSimulation"("userId", "companyId", "status");

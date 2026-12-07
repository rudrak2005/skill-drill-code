-- Simulation Arena (SIM-150 Competitive + Math Simulation Bank & Contests)

CREATE TABLE "SimulationProblem" (
  "id" UUID NOT NULL,
  "code" VARCHAR(24) NOT NULL,
  "slug" VARCHAR(140) NOT NULL,
  "title" VARCHAR(200) NOT NULL,
  "difficulty" "ProblemDifficulty" NOT NULL DEFAULT 'CORE',
  "topic" VARCHAR(80) NOT NULL,
  "subtopic" VARCHAR(120) NOT NULL,
  "pattern" VARCHAR(140) NOT NULL,
  "dataStructure" VARCHAR(120) NOT NULL,
  "domain" VARCHAR(120) NOT NULL,
  "statement" TEXT NOT NULL,
  "inputFormat" TEXT NOT NULL,
  "outputFormat" TEXT NOT NULL,
  "exampleText" TEXT NOT NULL,
  "constraintsText" TEXT NOT NULL,
  "optimalApproach" TEXT NOT NULL,
  "complexity" VARCHAR(120) NOT NULL,
  "diagramSpecJson" JSONB,
  "sampleTestsJson" JSONB NOT NULL DEFAULT '[]',
  "isPublished" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "SimulationProblem_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "SimulationProblem_code_key" ON "SimulationProblem"("code");
CREATE UNIQUE INDEX "SimulationProblem_slug_key" ON "SimulationProblem"("slug");
CREATE INDEX "SimulationProblem_difficulty_topic_isPublished_idx" ON "SimulationProblem"("difficulty", "topic", "isPublished");
CREATE INDEX "SimulationProblem_code_idx" ON "SimulationProblem"("code");

CREATE TABLE "SimulationSubmission" (
  "id" UUID NOT NULL,
  "problemId" UUID NOT NULL,
  "userId" UUID NOT NULL,
  "language" VARCHAR(32) NOT NULL,
  "code" TEXT NOT NULL,
  "status" VARCHAR(32) NOT NULL,
  "passedCount" INTEGER NOT NULL DEFAULT 0,
  "totalCount" INTEGER NOT NULL DEFAULT 0,
  "runtimeMs" INTEGER,
  "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "SimulationSubmission_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "SimulationSubmission_problemId_fkey" FOREIGN KEY ("problemId") REFERENCES "SimulationProblem"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "SimulationSubmission_userId_problemId_status_idx" ON "SimulationSubmission"("userId", "problemId", "status");
CREATE INDEX "SimulationSubmission_problemId_submittedAt_idx" ON "SimulationSubmission"("problemId", "submittedAt");

CREATE TABLE "SimulationUserStat" (
  "id" UUID NOT NULL,
  "userId" UUID NOT NULL,
  "displayName" VARCHAR(120) NOT NULL,
  "solvedCount" INTEGER NOT NULL DEFAULT 0,
  "totalScore" INTEGER NOT NULL DEFAULT 0,
  "rookieSolved" INTEGER NOT NULL DEFAULT 0,
  "coreSolved" INTEGER NOT NULL DEFAULT 0,
  "eliteSolved" INTEGER NOT NULL DEFAULT 0,
  "apexSolved" INTEGER NOT NULL DEFAULT 0,
  "quantumSolved" INTEGER NOT NULL DEFAULT 0,
  "mindbendSolved" INTEGER NOT NULL DEFAULT 0,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "SimulationUserStat_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "SimulationUserStat_userId_key" ON "SimulationUserStat"("userId");
CREATE INDEX "SimulationUserStat_totalScore_solvedCount_idx" ON "SimulationUserStat"("totalScore", "solvedCount");

CREATE TABLE "SimulationContest" (
  "id" UUID NOT NULL,
  "slug" VARCHAR(120) NOT NULL,
  "title" VARCHAR(200) NOT NULL,
  "description" TEXT NOT NULL,
  "tierFocus" VARCHAR(60) NOT NULL DEFAULT 'APEX_QUANTUM_MINDBEND',
  "startsAt" TIMESTAMP(3) NOT NULL,
  "endsAt" TIMESTAMP(3) NOT NULL,
  "durationMinutes" INTEGER NOT NULL DEFAULT 120,
  "status" VARCHAR(24) NOT NULL DEFAULT 'LIVE',
  "problemCodesJson" JSONB NOT NULL DEFAULT '[]',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "SimulationContest_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "SimulationContest_slug_key" ON "SimulationContest"("slug");
CREATE INDEX "SimulationContest_status_startsAt_idx" ON "SimulationContest"("status", "startsAt");

CREATE TABLE "SimulationContestEntry" (
  "id" UUID NOT NULL,
  "contestId" UUID NOT NULL,
  "userId" UUID NOT NULL,
  "displayName" VARCHAR(120) NOT NULL,
  "score" INTEGER NOT NULL DEFAULT 0,
  "solvedCount" INTEGER NOT NULL DEFAULT 0,
  "penaltyMinutes" INTEGER NOT NULL DEFAULT 0,
  "solvedCodesJson" JSONB NOT NULL DEFAULT '[]',
  "registeredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,

  CONSTRAINT "SimulationContestEntry_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "SimulationContestEntry_contestId_fkey" FOREIGN KEY ("contestId") REFERENCES "SimulationContest"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "SimulationContestEntry_contestId_userId_key" ON "SimulationContestEntry"("contestId", "userId");
CREATE INDEX "SimulationContestEntry_contestId_score_penaltyMinutes_idx" ON "SimulationContestEntry"("contestId", "score", "penaltyMinutes");

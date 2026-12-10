-- AAEI Phase 3: Execution API additive schema support

ALTER TYPE "ProblemLanguage" ADD VALUE IF NOT EXISTS 'CPP20';
ALTER TYPE "ProblemLanguage" ADD VALUE IF NOT EXISTS 'C';
ALTER TYPE "ProblemLanguage" ADD VALUE IF NOT EXISTS 'RUST';
ALTER TYPE "ProblemLanguage" ADD VALUE IF NOT EXISTS 'GO';
ALTER TYPE "ProblemLanguage" ADD VALUE IF NOT EXISTS 'CSHARP';
ALTER TYPE "ProblemLanguage" ADD VALUE IF NOT EXISTS 'KOTLIN';

ALTER TYPE "ExecutionJobStatus" ADD VALUE IF NOT EXISTS 'CANCELLED';

CREATE TABLE "Execution" (
  "id" UUID NOT NULL,
  "userId" UUID NOT NULL,
  "problemId" UUID,
  "problemVersionId" UUID,
  "simulationProblemId" UUID,
  "problemSlug" VARCHAR(160),
  "contestSlug" VARCHAR(160),
  "mode" VARCHAR(32) NOT NULL,
  "language" "ProblemLanguage" NOT NULL,
  "status" "ExecutionJobStatus" NOT NULL DEFAULT 'QUEUED',
  "phase" VARCHAR(24) NOT NULL DEFAULT 'QUEUED',
  "sourceCode" TEXT NOT NULL,
  "stdin" TEXT NOT NULL DEFAULT '',
  "idempotencyKey" VARCHAR(100) NOT NULL,
  "requestHash" VARCHAR(64) NOT NULL,
  "queueJobId" VARCHAR(100) NOT NULL,
  "submissionId" UUID,
  "verdict" "ProblemSubmissionVerdict",
  "passedTests" INTEGER NOT NULL DEFAULT 0,
  "totalTests" INTEGER NOT NULL DEFAULT 0,
  "executionTimeMs" INTEGER,
  "compileTimeMs" INTEGER,
  "memoryUsedKb" INTEGER,
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "maxAttempts" INTEGER NOT NULL DEFAULT 3,
  "workerId" VARCHAR(100),
  "result" JSONB,
  "errorMessage" TEXT,
  "failureCategory" VARCHAR(48),
  "cancellationReason" VARCHAR(48),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  "assignedAt" TIMESTAMP(3),
  "startedAt" TIMESTAMP(3),
  "completedAt" TIMESTAMP(3),
  "cancelledAt" TIMESTAMP(3),

  CONSTRAINT "Execution_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "Execution_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "Execution_problemId_fkey" FOREIGN KEY ("problemId") REFERENCES "Problem"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "Execution_problemVersionId_fkey" FOREIGN KEY ("problemVersionId") REFERENCES "ProblemVersion"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "Execution_simulationProblemId_fkey" FOREIGN KEY ("simulationProblemId") REFERENCES "SimulationProblem"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "Execution_submissionId_fkey" FOREIGN KEY ("submissionId") REFERENCES "ProblemSubmission"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "Execution_queueJobId_key" ON "Execution"("queueJobId");
CREATE UNIQUE INDEX "Execution_submissionId_key" ON "Execution"("submissionId");
CREATE UNIQUE INDEX "Execution_userId_idempotencyKey_key" ON "Execution"("userId", "idempotencyKey");
CREATE INDEX "Execution_userId_createdAt_idx" ON "Execution"("userId", "createdAt");
CREATE INDEX "Execution_status_createdAt_idx" ON "Execution"("status", "createdAt");
CREATE INDEX "Execution_mode_status_createdAt_idx" ON "Execution"("mode", "status", "createdAt");
CREATE INDEX "Execution_problemId_createdAt_idx" ON "Execution"("problemId", "createdAt");
CREATE INDEX "Execution_simulationProblemId_createdAt_idx" ON "Execution"("simulationProblemId", "createdAt");

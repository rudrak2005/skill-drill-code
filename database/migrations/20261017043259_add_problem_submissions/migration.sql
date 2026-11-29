-- CreateEnum
CREATE TYPE "ProblemSubmissionVerdict" AS ENUM ('ACCEPTED', 'WRONG_ANSWER', 'COMPILATION_ERROR', 'RUNTIME_ERROR', 'TIME_LIMIT_EXCEEDED', 'MEMORY_LIMIT_EXCEEDED', 'OUTPUT_LIMIT_EXCEEDED', 'INTERNAL_ERROR');

-- CreateTable
CREATE TABLE "ProblemSubmission" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "problemId" UUID NOT NULL,
    "problemVersionId" UUID NOT NULL,
    "language" "ProblemLanguage" NOT NULL,
    "sourceCode" TEXT NOT NULL,
    "verdict" "ProblemSubmissionVerdict" NOT NULL,
    "passedTestCases" INTEGER NOT NULL DEFAULT 0,
    "totalTestCases" INTEGER NOT NULL,
    "executionTimeMs" INTEGER,
    "memoryKb" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProblemSubmission_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ProblemSubmission_userId_createdAt_idx" ON "ProblemSubmission"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "ProblemSubmission_problemId_createdAt_idx" ON "ProblemSubmission"("problemId", "createdAt");

-- CreateIndex
CREATE INDEX "ProblemSubmission_problemVersionId_createdAt_idx" ON "ProblemSubmission"("problemVersionId", "createdAt");

-- CreateIndex
CREATE INDEX "ProblemSubmission_verdict_createdAt_idx" ON "ProblemSubmission"("verdict", "createdAt");

-- AddForeignKey
ALTER TABLE "ProblemSubmission" ADD CONSTRAINT "ProblemSubmission_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProblemSubmission" ADD CONSTRAINT "ProblemSubmission_problemId_fkey" FOREIGN KEY ("problemId") REFERENCES "Problem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProblemSubmission" ADD CONSTRAINT "ProblemSubmission_problemVersionId_fkey" FOREIGN KEY ("problemVersionId") REFERENCES "ProblemVersion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

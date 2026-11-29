-- CreateTable
CREATE TABLE "ProblemSolveSession" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "problemId" UUID NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),
    "solveTimeSeconds" INTEGER,
    "completedBySubmissionId" UUID,

    CONSTRAINT "ProblemSolveSession_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ProblemSolveSession_completedBySubmissionId_key" ON "ProblemSolveSession"("completedBySubmissionId");

-- CreateIndex
CREATE INDEX "ProblemSolveSession_userId_startedAt_idx" ON "ProblemSolveSession"("userId", "startedAt");

-- CreateIndex
CREATE INDEX "ProblemSolveSession_problemId_startedAt_idx" ON "ProblemSolveSession"("problemId", "startedAt");

-- CreateIndex
CREATE INDEX "ProblemSolveSession_userId_completedAt_idx" ON "ProblemSolveSession"("userId", "completedAt");

-- AddForeignKey
ALTER TABLE "ProblemSolveSession" ADD CONSTRAINT "ProblemSolveSession_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProblemSolveSession" ADD CONSTRAINT "ProblemSolveSession_problemId_fkey" FOREIGN KEY ("problemId") REFERENCES "Problem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProblemSolveSession" ADD CONSTRAINT "ProblemSolveSession_completedBySubmissionId_fkey" FOREIGN KEY ("completedBySubmissionId") REFERENCES "ProblemSubmission"("id") ON DELETE SET NULL ON UPDATE CASCADE;

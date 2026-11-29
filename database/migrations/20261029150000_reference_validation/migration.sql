CREATE TABLE "ProblemTestValidationRun" (
    "id" UUID NOT NULL,
    "suiteId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "strategy" VARCHAR(40) NOT NULL DEFAULT 'TRUSTED_REFERENCE',
    "status" VARCHAR(24) NOT NULL,
    "totalCases" INTEGER NOT NULL,
    "passedCases" INTEGER NOT NULL DEFAULT 0,
    "failedCases" INTEGER NOT NULL DEFAULT 0,
    "invalidCases" INTEGER NOT NULL DEFAULT 0,
    "unsupportedCases" INTEGER NOT NULL DEFAULT 0,
    "contradictionCount" INTEGER NOT NULL DEFAULT 0,
    "summaryJson" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ProblemTestValidationRun_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ProblemTestValidationResult" (
    "id" UUID NOT NULL,
    "runId" UUID NOT NULL,
    "testCaseId" UUID NOT NULL,
    "status" VARCHAR(24) NOT NULL,
    "expectedOutputJson" TEXT,
    "actualOutputJson" TEXT,
    "details" TEXT NOT NULL,
    "checkedAssertions" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ProblemTestValidationResult_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "ProblemTestValidationRun"
    ADD CONSTRAINT "ProblemTestValidationRun_suiteId_fkey"
    FOREIGN KEY ("suiteId") REFERENCES "ProblemTestSuite"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProblemTestValidationRun"
    ADD CONSTRAINT "ProblemTestValidationRun_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProblemTestValidationResult"
    ADD CONSTRAINT "ProblemTestValidationResult_runId_fkey"
    FOREIGN KEY ("runId") REFERENCES "ProblemTestValidationRun"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProblemTestValidationResult"
    ADD CONSTRAINT "ProblemTestValidationResult_testCaseId_fkey"
    FOREIGN KEY ("testCaseId") REFERENCES "AiGeneratedProblemTestCase"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

CREATE INDEX "ProblemTestValidationRun_userId_createdAt_idx"
    ON "ProblemTestValidationRun"("userId", "createdAt");
CREATE INDEX "ProblemTestValidationRun_suiteId_createdAt_idx"
    ON "ProblemTestValidationRun"("suiteId", "createdAt");
CREATE INDEX "ProblemTestValidationResult_runId_status_idx"
    ON "ProblemTestValidationResult"("runId", "status");
CREATE UNIQUE INDEX "ProblemTestValidationResult_runId_testCaseId_key"
    ON "ProblemTestValidationResult"("runId", "testCaseId");

CREATE TABLE "ProblemTestSuite" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "dnaId" UUID NOT NULL,
    "variantId" UUID NOT NULL,
    "categories" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "caseCount" INTEGER NOT NULL,
    "status" VARCHAR(24) NOT NULL DEFAULT 'DRAFT',
    "executionStatus" VARCHAR(24) NOT NULL DEFAULT 'NOT_RUN',
    "provider" VARCHAR(40) NOT NULL,
    "model" VARCHAR(160) NOT NULL,
    "promptVersion" VARCHAR(80) NOT NULL,
    "promptTokens" INTEGER,
    "completionTokens" INTEGER,
    "totalTokens" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ProblemTestSuite_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "AiGeneratedProblemTestCase" (
    "id" UUID NOT NULL,
    "suiteId" UUID NOT NULL,
    "ordinal" INTEGER NOT NULL,
    "category" VARCHAR(24) NOT NULL,
    "title" VARCHAR(160) NOT NULL,
    "purpose" TEXT NOT NULL,
    "inputDataJson" TEXT NOT NULL,
    "expectedOutputJson" TEXT NOT NULL,
    "oracleType" VARCHAR(24) NOT NULL,
    "property" TEXT,
    "assertions" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "tags" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "status" VARCHAR(24) NOT NULL DEFAULT 'UNVERIFIED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AiGeneratedProblemTestCase_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "ProblemTestSuite"
    ADD CONSTRAINT "ProblemTestSuite_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProblemTestSuite"
    ADD CONSTRAINT "ProblemTestSuite_dnaId_fkey"
    FOREIGN KEY ("dnaId") REFERENCES "ProblemDNA"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProblemTestSuite"
    ADD CONSTRAINT "ProblemTestSuite_variantId_fkey"
    FOREIGN KEY ("variantId") REFERENCES "ProblemVariant"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AiGeneratedProblemTestCase"
    ADD CONSTRAINT "AiGeneratedProblemTestCase_suiteId_fkey"
    FOREIGN KEY ("suiteId") REFERENCES "ProblemTestSuite"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

CREATE INDEX "ProblemTestSuite_userId_createdAt_idx"
    ON "ProblemTestSuite"("userId", "createdAt");
CREATE INDEX "ProblemTestSuite_variantId_createdAt_idx"
    ON "ProblemTestSuite"("variantId", "createdAt");
CREATE INDEX "ProblemTestSuite_dnaId_createdAt_idx"
    ON "ProblemTestSuite"("dnaId", "createdAt");
CREATE UNIQUE INDEX "AiGeneratedProblemTestCase_suiteId_ordinal_key"
    ON "AiGeneratedProblemTestCase"("suiteId", "ordinal");
CREATE INDEX "AiGeneratedProblemTestCase_category_status_idx"
    ON "AiGeneratedProblemTestCase"("category", "status");

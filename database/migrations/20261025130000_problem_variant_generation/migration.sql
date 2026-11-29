CREATE TABLE "ProblemVariant" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "dnaId" UUID NOT NULL,
    "variantType" VARCHAR(24) NOT NULL,
    "transformationSummary" TEXT NOT NULL,
    "title" VARCHAR(180) NOT NULL,
    "algorithm" VARCHAR(160) NOT NULL,
    "dataStructures" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "inputSpec" TEXT NOT NULL,
    "outputSpec" TEXT NOT NULL,
    "constraints" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "objective" TEXT NOT NULL,
    "simulationModel" TEXT NOT NULL,
    "interviewAngle" TEXT NOT NULL,
    "difficultyClass" VARCHAR(24) NOT NULL,
    "status" VARCHAR(24) NOT NULL DEFAULT 'DRAFT',
    "provider" VARCHAR(40) NOT NULL,
    "model" VARCHAR(160) NOT NULL,
    "promptVersion" VARCHAR(80) NOT NULL,
    "promptTokens" INTEGER,
    "completionTokens" INTEGER,
    "totalTokens" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ProblemVariant_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "ProblemVariant"
    ADD CONSTRAINT "ProblemVariant_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ProblemVariant"
    ADD CONSTRAINT "ProblemVariant_dnaId_fkey"
    FOREIGN KEY ("dnaId") REFERENCES "ProblemDNA"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

CREATE INDEX "ProblemVariant_userId_createdAt_idx"
    ON "ProblemVariant"("userId", "createdAt");
CREATE INDEX "ProblemVariant_dnaId_createdAt_idx"
    ON "ProblemVariant"("dnaId", "createdAt");
CREATE INDEX "ProblemVariant_userId_variantType_createdAt_idx"
    ON "ProblemVariant"("userId", "variantType", "createdAt");

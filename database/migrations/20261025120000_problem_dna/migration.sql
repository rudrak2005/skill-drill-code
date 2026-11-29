CREATE TABLE "ProblemDNA" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "sourceId" UUID NOT NULL,
    "patternId" UUID,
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
    CONSTRAINT "ProblemDNA_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "ProblemDNA"
    ADD CONSTRAINT "ProblemDNA_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ProblemDNA"
    ADD CONSTRAINT "ProblemDNA_sourceId_fkey"
    FOREIGN KEY ("sourceId") REFERENCES "ResearchSource"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ProblemDNA"
    ADD CONSTRAINT "ProblemDNA_patternId_fkey"
    FOREIGN KEY ("patternId") REFERENCES "ResearchPattern"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX "ProblemDNA_userId_createdAt_idx"
    ON "ProblemDNA"("userId", "createdAt");
CREATE INDEX "ProblemDNA_sourceId_createdAt_idx"
    ON "ProblemDNA"("sourceId", "createdAt");
CREATE INDEX "ProblemDNA_patternId_idx"
    ON "ProblemDNA"("patternId");
CREATE INDEX "ProblemDNA_userId_difficultyClass_createdAt_idx"
    ON "ProblemDNA"("userId", "difficultyClass", "createdAt");

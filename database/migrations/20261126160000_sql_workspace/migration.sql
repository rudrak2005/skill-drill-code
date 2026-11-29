-- CreateTable
CREATE TABLE "SqlChallenge" (
    "id" UUID NOT NULL,
    "slug" VARCHAR(120) NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "difficulty" VARCHAR(40) NOT NULL,
    "topic" VARCHAR(120) NOT NULL,
    "description" TEXT NOT NULL,
    "schemaSql" TEXT NOT NULL,
    "seedSql" TEXT NOT NULL,
    "solutionSql" TEXT NOT NULL,
    "orderSensitive" BOOLEAN NOT NULL DEFAULT false,
    "performanceHint" VARCHAR(500),
    "expectedTablesJson" JSONB NOT NULL,
    "isPublished" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SqlChallenge_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SqlSubmission" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "challengeId" UUID NOT NULL,
    "querySql" TEXT NOT NULL,
    "verdict" VARCHAR(40) NOT NULL,
    "executionTimeMs" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "rowCount" INTEGER NOT NULL DEFAULT 0,
    "queryPlanJson" JSONB,
    "performanceRating" VARCHAR(40),
    "errorMessage" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SqlSubmission_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "SqlChallenge_slug_key" ON "SqlChallenge"("slug");

-- CreateIndex
CREATE INDEX "SqlChallenge_difficulty_idx" ON "SqlChallenge"("difficulty");

-- CreateIndex
CREATE INDEX "SqlChallenge_topic_idx" ON "SqlChallenge"("topic");

-- CreateIndex
CREATE INDEX "SqlChallenge_isPublished_idx" ON "SqlChallenge"("isPublished");

-- CreateIndex
CREATE INDEX "SqlSubmission_userId_challengeId_createdAt_idx" ON "SqlSubmission"("userId", "challengeId", "createdAt");

-- CreateIndex
CREATE INDEX "SqlSubmission_verdict_idx" ON "SqlSubmission"("verdict");

-- AddForeignKey
ALTER TABLE "SqlSubmission" ADD CONSTRAINT "SqlSubmission_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SqlSubmission" ADD CONSTRAINT "SqlSubmission_challengeId_fkey" FOREIGN KEY ("challengeId") REFERENCES "SqlChallenge"("id") ON DELETE CASCADE ON UPDATE CASCADE;

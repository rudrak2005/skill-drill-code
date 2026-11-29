-- CreateTable
CREATE TABLE "UserTopicMastery" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "topicId" UUID NOT NULL,
    "topicSlug" VARCHAR(120) NOT NULL,
    "topicName" VARCHAR(120) NOT NULL,
    "masteryScore" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "masteryLevel" VARCHAR(40) NOT NULL DEFAULT 'Novice',
    "solvedCount" INTEGER NOT NULL DEFAULT 0,
    "attemptCount" INTEGER NOT NULL DEFAULT 0,
    "errorCount" INTEGER NOT NULL DEFAULT 0,
    "hintCount" INTEGER NOT NULL DEFAULT 0,
    "retryCount" INTEGER NOT NULL DEFAULT 0,
    "avgSolveTimeSeconds" DOUBLE PRECISION,
    "lastActivityAt" TIMESTAMP(3),
    "decayFactor" DOUBLE PRECISION NOT NULL DEFAULT 1.0,
    "metricsJson" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UserTopicMastery_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserSkillGraphSnapshot" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "overallScore" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "nodesCount" INTEGER NOT NULL DEFAULT 0,
    "edgesCount" INTEGER NOT NULL DEFAULT 0,
    "radarDataJson" TEXT NOT NULL,
    "graphDataJson" TEXT NOT NULL,
    "recommendationsJson" TEXT,
    "computedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UserSkillGraphSnapshot_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "UserTopicMastery" ADD CONSTRAINT "UserTopicMastery_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserTopicMastery" ADD CONSTRAINT "UserTopicMastery_topicId_fkey" FOREIGN KEY ("topicId") REFERENCES "Topic"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserSkillGraphSnapshot" ADD CONSTRAINT "UserSkillGraphSnapshot_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- CreateIndex
CREATE UNIQUE INDEX "UserTopicMastery_userId_topicId_key" ON "UserTopicMastery"("userId", "topicId");

-- CreateIndex
CREATE INDEX "UserTopicMastery_userId_masteryScore_idx" ON "UserTopicMastery"("userId", "masteryScore");

-- CreateIndex
CREATE INDEX "UserTopicMastery_topicSlug_idx" ON "UserTopicMastery"("topicSlug");

-- CreateIndex
CREATE INDEX "UserSkillGraphSnapshot_userId_computedAt_idx" ON "UserSkillGraphSnapshot"("userId", "computedAt");

-- CreateTable
CREATE TABLE "UserRoadmap" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "targetRole" VARCHAR(120) NOT NULL DEFAULT 'Full Stack / SDE',
    "targetCompanyTier" VARCHAR(60) NOT NULL DEFAULT 'tier-1',
    "targetDailyMinutes" INTEGER NOT NULL DEFAULT 45,
    "targetCompletionDate" TIMESTAMP(3),
    "readinessScore" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "currentStageIndex" INTEGER NOT NULL DEFAULT 0,
    "stagesJson" JSONB NOT NULL,
    "dailyPlanJson" JSONB NOT NULL,
    "lastGeneratedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UserRoadmap_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "UserRoadmap_userId_key" ON "UserRoadmap"("userId");

-- CreateIndex
CREATE INDEX "UserRoadmap_userId_idx" ON "UserRoadmap"("userId");

-- CreateIndex
CREATE INDEX "UserRoadmap_targetCompanyTier_idx" ON "UserRoadmap"("targetCompanyTier");

-- AddForeignKey
ALTER TABLE "UserRoadmap" ADD CONSTRAINT "UserRoadmap_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

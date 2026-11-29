-- AlterTable
ALTER TABLE "DsaProjectBlueprint" ADD COLUMN "architectureJson" JSONB;

-- CreateTable
CREATE TABLE "ProjectBuildSession" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "projectSlug" VARCHAR(140) NOT NULL,
    "title" VARCHAR(180) NOT NULL,
    "currentStep" INTEGER NOT NULL DEFAULT 0,
    "completedStepsJson" JSONB NOT NULL,
    "codeByStepJson" JSONB NOT NULL,
    "lastRunOutputJson" JSONB,
    "aiReviewJson" JSONB,
    "status" VARCHAR(40) NOT NULL DEFAULT 'IN_PROGRESS',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProjectBuildSession_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ProjectBuildSession_userId_projectSlug_key" ON "ProjectBuildSession"("userId", "projectSlug");

-- CreateIndex
CREATE INDEX "ProjectBuildSession_userId_updatedAt_idx" ON "ProjectBuildSession"("userId", "updatedAt");

-- AddForeignKey
ALTER TABLE "ProjectBuildSession" ADD CONSTRAINT "ProjectBuildSession_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

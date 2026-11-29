-- AlterTable
ALTER TABLE "AssessmentAttempt"
ADD COLUMN "autoScore" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN "manualScore" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN "gradingStatus" VARCHAR(40) NOT NULL DEFAULT 'PENDING',
ADD COLUMN "reviewerNote" TEXT,
ADD COLUMN "gradedAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "SkillPassport" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "headline" VARCHAR(200) NOT NULL DEFAULT 'Software & Algorithms Engineer',
    "summaryBio" TEXT,
    "projectsJson" JSONB NOT NULL,
    "interviewPracticeJson" JSONB NOT NULL,
    "snapshotJson" JSONB NOT NULL,
    "overallScore" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "lastSyncedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SkillPassport_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AssessmentAttempt_gradingStatus_idx" ON "AssessmentAttempt"("gradingStatus");

-- CreateIndex
CREATE UNIQUE INDEX "SkillPassport_userId_key" ON "SkillPassport"("userId");

-- CreateIndex
CREATE INDEX "SkillPassport_userId_idx" ON "SkillPassport"("userId");

-- AddForeignKey
ALTER TABLE "SkillPassport" ADD CONSTRAINT "SkillPassport_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

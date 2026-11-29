-- CreateTable
CREATE TABLE "JobSkillGapSnapshot" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "jobId" UUID NOT NULL,
    "matchPercent" INTEGER NOT NULL,
    "requiredSkillsJson" JSONB NOT NULL,
    "currentSkillsJson" JSONB NOT NULL,
    "missingSkillsJson" JSONB NOT NULL,
    "recommendationsJson" JSONB NOT NULL,
    "passportLinked" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "JobSkillGapSnapshot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RecruiterOrg" (
    "id" UUID NOT NULL,
    "ownerId" UUID NOT NULL,
    "name" VARCHAR(160) NOT NULL,
    "slug" VARCHAR(140) NOT NULL,
    "domain" VARCHAR(160) NOT NULL,
    "planTier" VARCHAR(32) NOT NULL DEFAULT 'STARTER',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RecruiterOrg_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RecruiterMember" (
    "id" UUID NOT NULL,
    "orgId" UUID NOT NULL,
    "userId" UUID,
    "email" VARCHAR(180) NOT NULL,
    "role" VARCHAR(32) NOT NULL DEFAULT 'RECRUITER',
    "permissionsJson" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RecruiterMember_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RecruiterAssessment" (
    "id" UUID NOT NULL,
    "orgId" UUID NOT NULL,
    "createdById" UUID NOT NULL,
    "title" VARCHAR(180) NOT NULL,
    "roleTitle" VARCHAR(140) NOT NULL,
    "skillsJson" JSONB NOT NULL,
    "difficulty" VARCHAR(32) NOT NULL DEFAULT 'CORE',
    "durationMinutes" INTEGER NOT NULL DEFAULT 60,
    "inviteCode" VARCHAR(32) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RecruiterAssessment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "JobSkillGapSnapshot_userId_createdAt_idx" ON "JobSkillGapSnapshot"("userId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "RecruiterOrg_slug_key" ON "RecruiterOrg"("slug");

-- CreateIndex
CREATE INDEX "RecruiterOrg_ownerId_idx" ON "RecruiterOrg"("ownerId");

-- CreateIndex
CREATE UNIQUE INDEX "RecruiterMember_orgId_email_key" ON "RecruiterMember"("orgId", "email");

-- CreateIndex
CREATE UNIQUE INDEX "RecruiterAssessment_inviteCode_key" ON "RecruiterAssessment"("inviteCode");

-- CreateIndex
CREATE INDEX "RecruiterAssessment_orgId_createdAt_idx" ON "RecruiterAssessment"("orgId", "createdAt");

-- AddForeignKey
ALTER TABLE "RecruiterMember" ADD CONSTRAINT "RecruiterMember_orgId_fkey" FOREIGN KEY ("orgId") REFERENCES "RecruiterOrg"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RecruiterAssessment" ADD CONSTRAINT "RecruiterAssessment_orgId_fkey" FOREIGN KEY ("orgId") REFERENCES "RecruiterOrg"("id") ON DELETE CASCADE ON UPDATE CASCADE;

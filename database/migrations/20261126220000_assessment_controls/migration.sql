-- AlterTable
ALTER TABLE "Assessment"
ADD COLUMN "visibility" VARCHAR(40) NOT NULL DEFAULT 'PRIVATE',
ADD COLUMN "maxAttempts" INTEGER NOT NULL DEFAULT 1,
ADD COLUMN "startsAt" TIMESTAMP(3),
ADD COLUMN "endsAt" TIMESTAMP(3),
ADD COLUMN "allowedLanguagesJson" JSONB,
ADD COLUMN "executionRestrictionsJson" JSONB;

-- CreateTable
CREATE TABLE "AssessmentInvitation" (
    "id" UUID NOT NULL,
    "assessmentId" UUID NOT NULL,
    "email" VARCHAR(200) NOT NULL,
    "inviteToken" VARCHAR(120) NOT NULL,
    "status" VARCHAR(40) NOT NULL DEFAULT 'PENDING',
    "expiresAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AssessmentInvitation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AssessmentAttempt" (
    "id" UUID NOT NULL,
    "assessmentId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "attemptNumber" INTEGER NOT NULL DEFAULT 1,
    "status" VARCHAR(40) NOT NULL DEFAULT 'IN_PROGRESS',
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "submittedAt" TIMESTAMP(3),
    "totalScore" INTEGER NOT NULL DEFAULT 0,
    "tabSwitchCount" INTEGER NOT NULL DEFAULT 0,
    "answersJson" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AssessmentAttempt_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Assessment_visibility_idx" ON "Assessment"("visibility");

-- CreateIndex
CREATE UNIQUE INDEX "AssessmentInvitation_inviteToken_key" ON "AssessmentInvitation"("inviteToken");

-- CreateIndex
CREATE UNIQUE INDEX "AssessmentInvitation_assessmentId_email_key" ON "AssessmentInvitation"("assessmentId", "email");

-- CreateIndex
CREATE INDEX "AssessmentInvitation_assessmentId_status_idx" ON "AssessmentInvitation"("assessmentId", "status");

-- CreateIndex
CREATE INDEX "AssessmentInvitation_inviteToken_idx" ON "AssessmentInvitation"("inviteToken");

-- CreateIndex
CREATE INDEX "AssessmentAttempt_assessmentId_userId_attemptNumber_idx" ON "AssessmentAttempt"("assessmentId", "userId", "attemptNumber");

-- CreateIndex
CREATE INDEX "AssessmentAttempt_status_idx" ON "AssessmentAttempt"("status");

-- AddForeignKey
ALTER TABLE "AssessmentInvitation" ADD CONSTRAINT "AssessmentInvitation_assessmentId_fkey" FOREIGN KEY ("assessmentId") REFERENCES "Assessment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssessmentAttempt" ADD CONSTRAINT "AssessmentAttempt_assessmentId_fkey" FOREIGN KEY ("assessmentId") REFERENCES "Assessment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssessmentAttempt" ADD CONSTRAINT "AssessmentAttempt_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

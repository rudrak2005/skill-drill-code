-- CreateTable
CREATE TABLE "RecruiterCandidatePipeline" (
    "id" UUID NOT NULL,
    "orgId" UUID NOT NULL,
    "assessmentId" UUID,
    "candidateEmail" VARCHAR(180) NOT NULL,
    "candidateName" VARCHAR(160) NOT NULL,
    "stage" VARCHAR(40) NOT NULL DEFAULT 'INVITED',
    "score" INTEGER,
    "shortlisted" BOOLEAN NOT NULL DEFAULT false,
    "inviteToken" VARCHAR(40) NOT NULL,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RecruiterCandidatePipeline_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RecruiterAuditLog" (
    "id" UUID NOT NULL,
    "orgId" UUID NOT NULL,
    "actorId" UUID NOT NULL,
    "actorEmail" VARCHAR(180) NOT NULL,
    "action" VARCHAR(80) NOT NULL,
    "target" VARCHAR(180) NOT NULL,
    "metadataJson" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RecruiterAuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "RecruiterCandidatePipeline_inviteToken_key" ON "RecruiterCandidatePipeline"("inviteToken");

-- CreateIndex
CREATE INDEX "RecruiterCandidatePipeline_orgId_stage_idx" ON "RecruiterCandidatePipeline"("orgId", "stage");

-- CreateIndex
CREATE INDEX "RecruiterAuditLog_orgId_createdAt_idx" ON "RecruiterAuditLog"("orgId", "createdAt");

-- AddForeignKey
ALTER TABLE "RecruiterCandidatePipeline" ADD CONSTRAINT "RecruiterCandidatePipeline_orgId_fkey" FOREIGN KEY ("orgId") REFERENCES "RecruiterOrg"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RecruiterAuditLog" ADD CONSTRAINT "RecruiterAuditLog_orgId_fkey" FOREIGN KEY ("orgId") REFERENCES "RecruiterOrg"("id") ON DELETE CASCADE ON UPDATE CASCADE;

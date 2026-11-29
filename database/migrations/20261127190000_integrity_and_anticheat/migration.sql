-- CreateTable
CREATE TABLE "IntegrityPolicy" (
    "id" UUID NOT NULL,
    "scope" VARCHAR(32) NOT NULL,
    "allowCopy" BOOLEAN NOT NULL DEFAULT true,
    "allowPaste" BOOLEAN NOT NULL DEFAULT true,
    "blockExternalPaste" BOOLEAN NOT NULL DEFAULT false,
    "visibleNotice" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "IntegrityPolicy_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IntegrityAuditEvent" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "scope" VARCHAR(32) NOT NULL,
    "eventType" VARCHAR(48) NOT NULL,
    "severity" VARCHAR(16) NOT NULL DEFAULT 'LOW',
    "detailsJson" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "IntegrityAuditEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AntiCheatFlag" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "submissionRef" VARCHAR(120) NOT NULL,
    "signalType" VARCHAR(48) NOT NULL,
    "confidenceScore" INTEGER NOT NULL,
    "status" VARCHAR(24) NOT NULL DEFAULT 'OPEN',
    "evidenceJson" JSONB NOT NULL,
    "reviewerNotes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AntiCheatFlag_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "IntegrityPolicy_scope_key" ON "IntegrityPolicy"("scope");

-- CreateIndex
CREATE INDEX "IntegrityAuditEvent_userId_createdAt_idx" ON "IntegrityAuditEvent"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "IntegrityAuditEvent_scope_eventType_idx" ON "IntegrityAuditEvent"("scope", "eventType");

-- CreateIndex
CREATE INDEX "AntiCheatFlag_status_createdAt_idx" ON "AntiCheatFlag"("status", "createdAt");

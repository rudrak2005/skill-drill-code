-- CreateTable
CREATE TABLE "ProctoringSession" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "assessmentRef" VARCHAR(120) NOT NULL,
    "consentGiven" BOOLEAN NOT NULL DEFAULT false,
    "requireFullscreen" BOOLEAN NOT NULL DEFAULT false,
    "trackFocus" BOOLEAN NOT NULL DEFAULT true,
    "transparencyNotice" TEXT NOT NULL,
    "focusEventsJson" JSONB NOT NULL,
    "status" VARCHAR(24) NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProctoringSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserNotification" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "channel" VARCHAR(32) NOT NULL DEFAULT 'IN_APP',
    "category" VARCHAR(48) NOT NULL DEFAULT 'CHALLENGE_REMINDER',
    "title" VARCHAR(180) NOT NULL,
    "message" TEXT NOT NULL,
    "isRead" BOOLEAN NOT NULL DEFAULT false,
    "scheduledFor" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UserNotification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NotificationPreference" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "inAppEnabled" BOOLEAN NOT NULL DEFAULT true,
    "emailEnabled" BOOLEAN NOT NULL DEFAULT true,
    "pushEnabled" BOOLEAN NOT NULL DEFAULT false,
    "remindersEnabled" BOOLEAN NOT NULL DEFAULT true,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "NotificationPreference_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AccessibilityAuditRecord" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "routePath" VARCHAR(160) NOT NULL,
    "score" INTEGER NOT NULL,
    "findingsJson" JSONB NOT NULL,
    "voiceRate" DOUBLE PRECISION NOT NULL DEFAULT 1.0,
    "highContrast" BOOLEAN NOT NULL DEFAULT false,
    "screenReaderMode" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AccessibilityAuditRecord_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ProctoringSession_userId_createdAt_idx" ON "ProctoringSession"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "UserNotification_userId_createdAt_idx" ON "UserNotification"("userId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "NotificationPreference_userId_key" ON "NotificationPreference"("userId");

-- CreateIndex
CREATE INDEX "AccessibilityAuditRecord_userId_createdAt_idx" ON "AccessibilityAuditRecord"("userId", "createdAt");

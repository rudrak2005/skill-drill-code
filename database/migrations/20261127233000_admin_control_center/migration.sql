-- Admin Control Center: AccountRestriction, PlatformAnnouncement, PlatformSetting
CREATE TABLE IF NOT EXISTS "AccountRestriction" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "userId" UUID NOT NULL,
    "actorId" UUID NOT NULL,
    "actionType" VARCHAR(40) NOT NULL,
    "reason" VARCHAR(500) NOT NULL,
    "previousState" VARCHAR(64),
    "newState" VARCHAR(64),
    "expiresAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AccountRestriction_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "AccountRestriction_userId_createdAt_idx" ON "AccountRestriction"("userId", "createdAt");
CREATE INDEX IF NOT EXISTS "AccountRestriction_actorId_createdAt_idx" ON "AccountRestriction"("actorId", "createdAt");

CREATE TABLE IF NOT EXISTS "PlatformAnnouncement" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "authorId" UUID NOT NULL,
    "title" VARCHAR(180) NOT NULL,
    "content" TEXT NOT NULL,
    "audience" VARCHAR(40) NOT NULL DEFAULT 'ALL',
    "status" VARCHAR(24) NOT NULL DEFAULT 'DRAFT',
    "scheduledFor" TIMESTAMP(3),
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PlatformAnnouncement_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "PlatformAnnouncement_status_createdAt_idx" ON "PlatformAnnouncement"("status", "createdAt");

CREATE TABLE IF NOT EXISTS "PlatformSetting" (
    "key" VARCHAR(100) NOT NULL,
    "valueJson" JSONB NOT NULL,
    "updatedBy" UUID,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PlatformSetting_pkey" PRIMARY KEY ("key")
);

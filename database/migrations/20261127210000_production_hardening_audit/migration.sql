-- Day 89: Production Hardening Audit table
CREATE TABLE IF NOT EXISTS "ProductionHardeningAudit" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "triggeredBy" UUID NOT NULL,
    "overallScore" INTEGER NOT NULL,
    "passedChecks" INTEGER NOT NULL,
    "totalChecks" INTEGER NOT NULL,
    "checksJson" JSONB NOT NULL,
    "metricsJson" JSONB NOT NULL,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProductionHardeningAudit_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "ProductionHardeningAudit_triggeredBy_createdAt_idx"
ON "ProductionHardeningAudit"("triggeredBy", "createdAt");

-- CreateTable
CREATE TABLE "DsaProjectBlueprint" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "slug" VARCHAR(140) NOT NULL,
    "title" VARCHAR(180) NOT NULL,
    "level" VARCHAR(40) NOT NULL DEFAULT 'FOUNDATION',
    "dsaConceptsJson" JSONB NOT NULL,
    "summary" TEXT NOT NULL,
    "whyThisProject" TEXT NOT NULL,
    "aiExplanation" TEXT NOT NULL,
    "milestonesJson" JSONB NOT NULL,
    "estimatedHours" INTEGER NOT NULL DEFAULT 6,
    "status" VARCHAR(40) NOT NULL DEFAULT 'SAVED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DsaProjectBlueprint_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "DsaProjectBlueprint_userId_createdAt_idx" ON "DsaProjectBlueprint"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "DsaProjectBlueprint_level_idx" ON "DsaProjectBlueprint"("level");

-- AddForeignKey
ALTER TABLE "DsaProjectBlueprint" ADD CONSTRAINT "DsaProjectBlueprint_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AlterTable
ALTER TABLE "SkillPassport"
ADD COLUMN "isPublic" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "shareSlug" VARCHAR(120),
ADD COLUMN "verificationCode" VARCHAR(80),
ADD COLUMN "achievementsJson" JSONB,
ADD COLUMN "certificatesJson" JSONB;

-- CreateTable
CREATE TABLE "SystemDesignCanvas" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "slug" VARCHAR(140) NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "description" TEXT,
    "isPublic" BOOLEAN NOT NULL DEFAULT false,
    "nodesJson" JSONB NOT NULL,
    "edgesJson" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SystemDesignCanvas_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "SkillPassport_shareSlug_key" ON "SkillPassport"("shareSlug");

-- CreateIndex
CREATE UNIQUE INDEX "SkillPassport_verificationCode_key" ON "SkillPassport"("verificationCode");

-- CreateIndex
CREATE INDEX "SkillPassport_isPublic_shareSlug_idx" ON "SkillPassport"("isPublic", "shareSlug");

-- CreateIndex
CREATE UNIQUE INDEX "SystemDesignCanvas_slug_key" ON "SystemDesignCanvas"("slug");

-- CreateIndex
CREATE INDEX "SystemDesignCanvas_userId_updatedAt_idx" ON "SystemDesignCanvas"("userId", "updatedAt");

-- CreateIndex
CREATE INDEX "SystemDesignCanvas_isPublic_idx" ON "SystemDesignCanvas"("isPublic");

-- AddForeignKey
ALTER TABLE "SystemDesignCanvas" ADD CONSTRAINT "SystemDesignCanvas_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

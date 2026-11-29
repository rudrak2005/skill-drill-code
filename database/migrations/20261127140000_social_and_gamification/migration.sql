-- CreateTable
CREATE TABLE "SocialFollow" (
    "id" UUID NOT NULL,
    "followerId" UUID NOT NULL,
    "targetType" VARCHAR(24) NOT NULL DEFAULT 'USER',
    "targetId" VARCHAR(180) NOT NULL,
    "targetName" VARCHAR(180) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SocialFollow_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SocialActivity" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "authorName" VARCHAR(120) NOT NULL,
    "kind" VARCHAR(40) NOT NULL DEFAULT 'PROJECT_SHARE',
    "title" VARCHAR(200) NOT NULL,
    "summary" TEXT NOT NULL,
    "visibility" VARCHAR(32) NOT NULL DEFAULT 'PUBLIC',
    "metadataJson" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SocialActivity_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GamificationProfile" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "xp" INTEGER NOT NULL DEFAULT 0,
    "level" INTEGER NOT NULL DEFAULT 1,
    "currentStreak" INTEGER NOT NULL DEFAULT 1,
    "longestStreak" INTEGER NOT NULL DEFAULT 1,
    "badgesJson" JSONB NOT NULL,
    "achievementsJson" JSONB NOT NULL,
    "lastActivityDate" VARCHAR(32) NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GamificationProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GamificationCertificate" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "recipientName" VARCHAR(160) NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "verificationCode" VARCHAR(40) NOT NULL,
    "issuedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "metadataJson" JSONB,

    CONSTRAINT "GamificationCertificate_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "SocialFollow_followerId_targetType_targetId_key" ON "SocialFollow"("followerId", "targetType", "targetId");

-- CreateIndex
CREATE INDEX "SocialActivity_visibility_createdAt_idx" ON "SocialActivity"("visibility", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "GamificationProfile_userId_key" ON "GamificationProfile"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "GamificationCertificate_verificationCode_key" ON "GamificationCertificate"("verificationCode");

-- CreateIndex
CREATE INDEX "GamificationCertificate_userId_issuedAt_idx" ON "GamificationCertificate"("userId", "issuedAt");

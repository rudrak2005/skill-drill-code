-- CreateTable
CREATE TABLE "StudyGroup" (
    "id" UUID NOT NULL,
    "ownerId" UUID NOT NULL,
    "name" VARCHAR(140) NOT NULL,
    "description" TEXT NOT NULL,
    "inviteCode" VARCHAR(24) NOT NULL,
    "roadmapJson" JSONB NOT NULL,
    "challengesJson" JSONB NOT NULL,
    "membersJson" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "StudyGroup_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ForumPost" (
    "id" UUID NOT NULL,
    "authorId" UUID NOT NULL,
    "authorName" VARCHAR(120) NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "body" TEXT NOT NULL,
    "tagsJson" JSONB NOT NULL,
    "reactionsJson" JSONB NOT NULL,
    "repliesJson" JSONB NOT NULL,
    "acceptedReplyId" VARCHAR(80),
    "reportsJson" JSONB NOT NULL,
    "moderationStatus" VARCHAR(32) NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ForumPost_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserBlock" (
    "id" UUID NOT NULL,
    "blockerId" UUID NOT NULL,
    "blockedUserId" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UserBlock_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "StudyGroup_inviteCode_key" ON "StudyGroup"("inviteCode");

-- CreateIndex
CREATE INDEX "StudyGroup_ownerId_updatedAt_idx" ON "StudyGroup"("ownerId", "updatedAt");

-- CreateIndex
CREATE INDEX "ForumPost_moderationStatus_createdAt_idx" ON "ForumPost"("moderationStatus", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "UserBlock_blockerId_blockedUserId_key" ON "UserBlock"("blockerId", "blockedUserId");

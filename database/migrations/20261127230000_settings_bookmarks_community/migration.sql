-- Settings, Bookmarks, and Community tables & profile/notification extensions
ALTER TABLE "Profile"
  ADD COLUMN IF NOT EXISTS "showBookmarks" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "showCommunityActivity" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "showFollowers" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "themeMode" VARCHAR(16) NOT NULL DEFAULT 'system',
  ADD COLUMN IF NOT EXISTS "reducedMotion" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "uiDensity" VARCHAR(20) NOT NULL DEFAULT 'comfortable',
  ADD COLUMN IF NOT EXISTS "defaultEditorLanguage" VARCHAR(32) NOT NULL DEFAULT 'C++',
  ADD COLUMN IF NOT EXISTS "preferredTopics" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN IF NOT EXISTS "weeklyProblemTarget" INTEGER NOT NULL DEFAULT 7,
  ADD COLUMN IF NOT EXISTS "practiceMode" VARCHAR(32) NOT NULL DEFAULT 'balanced';

ALTER TABLE "NotificationPreference"
  ADD COLUMN IF NOT EXISTS "contestReminders" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "submissionAlerts" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "commentAlerts" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "replyMentionAlerts" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "followAlerts" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "achievementAlerts" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS "announcementAlerts" BOOLEAN NOT NULL DEFAULT true;

CREATE TABLE IF NOT EXISTS "ProblemBookmark" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "userId" UUID NOT NULL,
    "problemId" UUID NOT NULL,
    "note" TEXT,
    "revisionStatus" VARCHAR(24) NOT NULL DEFAULT 'TO_SOLVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ProblemBookmark_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "ProblemBookmark_userId_problemId_key" ON "ProblemBookmark"("userId", "problemId");
CREATE INDEX IF NOT EXISTS "ProblemBookmark_userId_updatedAt_idx" ON "ProblemBookmark"("userId", "updatedAt");

CREATE TABLE IF NOT EXISTS "BookmarkCollection" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "userId" UUID NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "description" VARCHAR(300),
    "isPublic" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "BookmarkCollection_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "BookmarkCollection_userId_updatedAt_idx" ON "BookmarkCollection"("userId", "updatedAt");

CREATE TABLE IF NOT EXISTS "BookmarkCollectionItem" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "collectionId" UUID NOT NULL,
    "bookmarkId" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "BookmarkCollectionItem_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "BookmarkCollectionItem_collectionId_fkey" FOREIGN KEY ("collectionId") REFERENCES "BookmarkCollection"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "BookmarkCollectionItem_bookmarkId_fkey" FOREIGN KEY ("bookmarkId") REFERENCES "ProblemBookmark"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "BookmarkCollectionItem_collectionId_bookmarkId_key" ON "BookmarkCollectionItem"("collectionId", "bookmarkId");
CREATE INDEX IF NOT EXISTS "BookmarkCollectionItem_bookmarkId_idx" ON "BookmarkCollectionItem"("bookmarkId");

CREATE TABLE IF NOT EXISTS "CommunityPost" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "authorId" UUID NOT NULL,
    "postType" VARCHAR(32) NOT NULL DEFAULT 'TEXT',
    "title" VARCHAR(180) NOT NULL,
    "content" TEXT NOT NULL,
    "topicCategory" VARCHAR(60) NOT NULL DEFAULT 'Algorithms',
    "tags" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "difficulty" VARCHAR(24),
    "problemSlug" VARCHAR(120),
    "codeSnippet" TEXT,
    "codeLanguage" VARCHAR(32),
    "bruteApproach" TEXT,
    "optimizedApproach" TEXT,
    "timeComplexity" VARCHAR(60),
    "spaceComplexity" VARCHAR(60),
    "edgeCases" TEXT,
    "status" VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
    "likesCount" INTEGER NOT NULL DEFAULT 0,
    "commentsCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CommunityPost_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "CommunityPost_status_createdAt_idx" ON "CommunityPost"("status", "createdAt");
CREATE INDEX IF NOT EXISTS "CommunityPost_authorId_createdAt_idx" ON "CommunityPost"("authorId", "createdAt");
CREATE INDEX IF NOT EXISTS "CommunityPost_topicCategory_createdAt_idx" ON "CommunityPost"("topicCategory", "createdAt");

CREATE TABLE IF NOT EXISTS "CommunityComment" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "postId" UUID NOT NULL,
    "authorId" UUID NOT NULL,
    "parentId" UUID,
    "content" TEXT NOT NULL,
    "isAccepted" BOOLEAN NOT NULL DEFAULT false,
    "likesCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CommunityComment_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "CommunityComment_postId_fkey" FOREIGN KEY ("postId") REFERENCES "CommunityPost"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "CommunityComment_postId_createdAt_idx" ON "CommunityComment"("postId", "createdAt");
CREATE INDEX IF NOT EXISTS "CommunityComment_authorId_idx" ON "CommunityComment"("authorId");

CREATE TABLE IF NOT EXISTS "CommunityLike" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "userId" UUID NOT NULL,
    "postId" UUID,
    "commentId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CommunityLike_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "CommunityLike_userId_postId_key" ON "CommunityLike"("userId", "postId");
CREATE UNIQUE INDEX IF NOT EXISTS "CommunityLike_userId_commentId_key" ON "CommunityLike"("userId", "commentId");
CREATE INDEX IF NOT EXISTS "CommunityLike_postId_idx" ON "CommunityLike"("postId");
CREATE INDEX IF NOT EXISTS "CommunityLike_commentId_idx" ON "CommunityLike"("commentId");

CREATE TABLE IF NOT EXISTS "CommunityReport" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "reporterId" UUID NOT NULL,
    "targetType" VARCHAR(20) NOT NULL,
    "targetId" UUID NOT NULL,
    "reason" VARCHAR(300) NOT NULL,
    "status" VARCHAR(24) NOT NULL DEFAULT 'OPEN',
    "reviewedBy" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CommunityReport_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "CommunityReport_status_createdAt_idx" ON "CommunityReport"("status", "createdAt");

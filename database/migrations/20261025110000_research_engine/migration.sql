CREATE TABLE "ResearchSource" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "sourceType" VARCHAR(24) NOT NULL,
    "title" VARCHAR(250) NOT NULL,
    "canonicalUrl" VARCHAR(2048),
    "publisher" VARCHAR(180),
    "author" VARCHAR(180),
    "publishedAt" TIMESTAMP(3),
    "retrievedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "contentText" TEXT NOT NULL,
    "contentHash" VARCHAR(64) NOT NULL,
    "extractionStatus" VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    "extractionError" VARCHAR(500),
    "extractionSummary" TEXT,
    "extractedTopics" JSONB,
    "provider" VARCHAR(40),
    "model" VARCHAR(160),
    "promptVersion" VARCHAR(80),
    "promptTokens" INTEGER,
    "completionTokens" INTEGER,
    "totalTokens" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ResearchSource_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ResearchPattern" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "sourceId" UUID NOT NULL,
    "title" VARCHAR(180) NOT NULL,
    "topic" VARCHAR(120) NOT NULL,
    "patternType" VARCHAR(40) NOT NULL,
    "summary" TEXT NOT NULL,
    "evidence" TEXT NOT NULL,
    "tags" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ResearchPattern_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "ResearchSource"
    ADD CONSTRAINT "ResearchSource_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ResearchPattern"
    ADD CONSTRAINT "ResearchPattern_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ResearchPattern"
    ADD CONSTRAINT "ResearchPattern_sourceId_fkey"
    FOREIGN KEY ("sourceId") REFERENCES "ResearchSource"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE UNIQUE INDEX "ResearchSource_userId_contentHash_key"
    ON "ResearchSource"("userId", "contentHash");
CREATE INDEX "ResearchSource_userId_createdAt_idx"
    ON "ResearchSource"("userId", "createdAt");
CREATE INDEX "ResearchSource_userId_extractionStatus_createdAt_idx"
    ON "ResearchSource"("userId", "extractionStatus", "createdAt");
CREATE INDEX "ResearchPattern_userId_sourceId_idx"
    ON "ResearchPattern"("userId", "sourceId");
CREATE INDEX "ResearchPattern_userId_topic_idx"
    ON "ResearchPattern"("userId", "topic");
CREATE INDEX "ResearchPattern_sourceId_patternType_idx"
    ON "ResearchPattern"("sourceId", "patternType");

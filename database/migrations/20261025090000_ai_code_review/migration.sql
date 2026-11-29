CREATE TABLE "AiCodeReview" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "problemSlug" VARCHAR(160) NOT NULL,
    "problemTitle" VARCHAR(180) NOT NULL,
    "language" VARCHAR(20) NOT NULL,
    "sourceCode" TEXT NOT NULL,
    "review" TEXT NOT NULL,
    "provider" VARCHAR(40) NOT NULL,
    "model" VARCHAR(160) NOT NULL,
    "promptVersion" VARCHAR(80) NOT NULL,
    "promptTokens" INTEGER,
    "completionTokens" INTEGER,
    "totalTokens" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AiCodeReview_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "AiCodeReview"
    ADD CONSTRAINT "AiCodeReview_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

CREATE INDEX "AiCodeReview_userId_createdAt_idx"
    ON "AiCodeReview"("userId", "createdAt");

CREATE INDEX "AiCodeReview_userId_problemSlug_createdAt_idx"
    ON "AiCodeReview"("userId", "problemSlug", "createdAt");

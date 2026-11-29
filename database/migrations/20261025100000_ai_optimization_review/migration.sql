CREATE TABLE "AiOptimizationReview" (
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
    CONSTRAINT "AiOptimizationReview_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "AiOptimizationReview"
    ADD CONSTRAINT "AiOptimizationReview_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

CREATE INDEX "AiOptimizationReview_userId_createdAt_idx"
    ON "AiOptimizationReview"("userId", "createdAt");

CREATE INDEX "AiOptimizationReview_userId_problemSlug_createdAt_idx"
    ON "AiOptimizationReview"("userId", "problemSlug", "createdAt");

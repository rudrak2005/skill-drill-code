-- Day 32: durable asynchronous AI jobs, provider attempts, usage and estimated cost metadata.
CREATE TYPE "AiJobStatus" AS ENUM ('QUEUED', 'PROCESSING', 'COMPLETED', 'FAILED');
CREATE TYPE "AiJobAttemptStatus" AS ENUM ('PROCESSING', 'COMPLETED', 'FAILED');

CREATE TABLE "AiJob" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "promptKey" VARCHAR(120) NOT NULL,
    "promptVersion" INTEGER NOT NULL,
    "systemPromptSnapshot" TEXT NOT NULL,
    "userPrompt" TEXT NOT NULL,
    "maxOutputTokens" INTEGER NOT NULL DEFAULT 1024,
    "status" "AiJobStatus" NOT NULL DEFAULT 'QUEUED',
    "provider" VARCHAR(40) NOT NULL,
    "model" VARCHAR(160) NOT NULL,
    "fallbackModel" VARCHAR(160),
    "fallbackUsed" BOOLEAN NOT NULL DEFAULT false,
    "output" TEXT,
    "errorCode" VARCHAR(80),
    "errorMessage" TEXT,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "maxAttempts" INTEGER NOT NULL DEFAULT 3,
    "idempotencyKey" VARCHAR(100) NOT NULL,
    "requestHash" VARCHAR(64) NOT NULL,
    "promptTokens" INTEGER,
    "completionTokens" INTEGER,
    "totalTokens" INTEGER,
    "estimatedCostUsd" DECIMAL(14,8),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "startedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    CONSTRAINT "AiJob_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "AiJobAttempt" (
    "id" UUID NOT NULL,
    "aiJobId" UUID NOT NULL,
    "attemptNumber" INTEGER NOT NULL,
    "provider" VARCHAR(40) NOT NULL,
    "model" VARCHAR(160) NOT NULL,
    "status" "AiJobAttemptStatus" NOT NULL DEFAULT 'PROCESSING',
    "promptTokens" INTEGER,
    "completionTokens" INTEGER,
    "totalTokens" INTEGER,
    "estimatedCostUsd" DECIMAL(14,8),
    "failureType" VARCHAR(120),
    "errorMessage" TEXT,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AiJobAttempt_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "AiJob_userId_idempotencyKey_key" ON "AiJob"("userId", "idempotencyKey");
CREATE INDEX "AiJob_userId_createdAt_idx" ON "AiJob"("userId", "createdAt");
CREATE INDEX "AiJob_status_createdAt_idx" ON "AiJob"("status", "createdAt");
CREATE INDEX "AiJob_status_updatedAt_idx" ON "AiJob"("status", "updatedAt");
CREATE UNIQUE INDEX "AiJobAttempt_aiJobId_attemptNumber_key" ON "AiJobAttempt"("aiJobId", "attemptNumber");
CREATE INDEX "AiJobAttempt_aiJobId_createdAt_idx" ON "AiJobAttempt"("aiJobId", "createdAt");
CREATE INDEX "AiJobAttempt_status_createdAt_idx" ON "AiJobAttempt"("status", "createdAt");

ALTER TABLE "AiJob"
  ADD CONSTRAINT "AiJob_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "AiJobAttempt"
  ADD CONSTRAINT "AiJobAttempt_aiJobId_fkey"
  FOREIGN KEY ("aiJobId") REFERENCES "AiJob"("id") ON DELETE CASCADE ON UPDATE CASCADE;
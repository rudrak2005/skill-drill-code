-- CreateTable
CREATE TABLE "InterviewSession" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "topic" VARCHAR(180) NOT NULL,
    "interviewType" VARCHAR(60) NOT NULL DEFAULT 'SYSTEM_DESIGN',
    "difficulty" VARCHAR(40) NOT NULL DEFAULT 'CORE',
    "status" VARCHAR(40) NOT NULL DEFAULT 'IN_PROGRESS',
    "currentTurn" INTEGER NOT NULL DEFAULT 1,
    "messagesJson" JSONB NOT NULL,
    "reportJson" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InterviewSession_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "InterviewSession_userId_createdAt_idx" ON "InterviewSession"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "InterviewSession_status_idx" ON "InterviewSession"("status");

-- AddForeignKey
ALTER TABLE "InterviewSession" ADD CONSTRAINT "InterviewSession_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

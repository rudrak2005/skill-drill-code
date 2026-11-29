-- CreateTable
CREATE TABLE "DailyChallenge" (
    "id" UUID NOT NULL,
    "challengeDate" DATE NOT NULL,
    "problemId" UUID NOT NULL,
    "problemVersionId" UUID NOT NULL,
    "difficulty" "ProblemDifficulty" NOT NULL,
    "topicSlug" VARCHAR(120),
    "topicName" VARCHAR(120),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DailyChallenge_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DailyChallengeCompletion" (
    "id" UUID NOT NULL,
    "dailyChallengeId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "submissionId" UUID,
    "completedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DailyChallengeCompletion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserDailyChallengeStreak" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "currentStreak" INTEGER NOT NULL DEFAULT 0,
    "longestStreak" INTEGER NOT NULL DEFAULT 0,
    "lastCompletedDate" DATE,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UserDailyChallengeStreak_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "DailyChallenge_challengeDate_key" ON "DailyChallenge"("challengeDate");

-- CreateIndex
CREATE INDEX "DailyChallenge_difficulty_challengeDate_idx" ON "DailyChallenge"("difficulty", "challengeDate");

-- CreateIndex
CREATE INDEX "DailyChallenge_topicSlug_challengeDate_idx" ON "DailyChallenge"("topicSlug", "challengeDate");

-- CreateIndex
CREATE INDEX "DailyChallenge_problemId_challengeDate_idx" ON "DailyChallenge"("problemId", "challengeDate");

-- CreateIndex
CREATE UNIQUE INDEX "DailyChallengeCompletion_submissionId_key" ON "DailyChallengeCompletion"("submissionId");

-- CreateIndex
CREATE INDEX "DailyChallengeCompletion_userId_completedAt_idx" ON "DailyChallengeCompletion"("userId", "completedAt");

-- CreateIndex
CREATE UNIQUE INDEX "DailyChallengeCompletion_dailyChallengeId_userId_key" ON "DailyChallengeCompletion"("dailyChallengeId", "userId");

-- CreateIndex
CREATE UNIQUE INDEX "UserDailyChallengeStreak_userId_key" ON "UserDailyChallengeStreak"("userId");

-- AddForeignKey
ALTER TABLE "DailyChallenge" ADD CONSTRAINT "DailyChallenge_problemId_fkey" FOREIGN KEY ("problemId") REFERENCES "Problem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DailyChallenge" ADD CONSTRAINT "DailyChallenge_problemVersionId_fkey" FOREIGN KEY ("problemVersionId") REFERENCES "ProblemVersion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DailyChallengeCompletion" ADD CONSTRAINT "DailyChallengeCompletion_dailyChallengeId_fkey" FOREIGN KEY ("dailyChallengeId") REFERENCES "DailyChallenge"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DailyChallengeCompletion" ADD CONSTRAINT "DailyChallengeCompletion_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DailyChallengeCompletion" ADD CONSTRAINT "DailyChallengeCompletion_submissionId_fkey" FOREIGN KEY ("submissionId") REFERENCES "ProblemSubmission"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserDailyChallengeStreak" ADD CONSTRAINT "UserDailyChallengeStreak_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

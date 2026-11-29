-- CreateTable
CREATE TABLE "UserProblemRecommendation" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "problemId" UUID NOT NULL,
    "strategy" VARCHAR(40) NOT NULL,
    "priorityScore" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "reason" VARCHAR(500) NOT NULL,
    "targetTopic" VARCHAR(120),
    "targetDifficulty" VARCHAR(40),
    "dismissed" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UserProblemRecommendation_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "UserProblemRecommendation" ADD CONSTRAINT "UserProblemRecommendation_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserProblemRecommendation" ADD CONSTRAINT "UserProblemRecommendation_problemId_fkey" FOREIGN KEY ("problemId") REFERENCES "Problem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- CreateIndex
CREATE UNIQUE INDEX "UserProblemRecommendation_userId_problemId_strategy_key" ON "UserProblemRecommendation"("userId", "problemId", "strategy");

-- CreateIndex
CREATE INDEX "UserProblemRecommendation_userId_priorityScore_idx" ON "UserProblemRecommendation"("userId", "priorityScore");

-- CreateIndex
CREATE INDEX "UserProblemRecommendation_strategy_idx" ON "UserProblemRecommendation"("strategy");

-- CreateTable
CREATE TABLE "DbmsScenario" (
    "id" UUID NOT NULL,
    "slug" VARCHAR(120) NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "category" VARCHAR(60) NOT NULL,
    "difficulty" VARCHAR(40) NOT NULL,
    "summary" VARCHAR(500) NOT NULL,
    "conceptNotes" TEXT NOT NULL,
    "scenarioPrompt" TEXT NOT NULL,
    "simulationConfigJson" JSONB NOT NULL,
    "questionsJson" JSONB NOT NULL,
    "isPublished" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DbmsScenario_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DbmsScenarioAttempt" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "scenarioId" UUID NOT NULL,
    "selectedOptionId" VARCHAR(120) NOT NULL,
    "isCorrect" BOOLEAN NOT NULL DEFAULT false,
    "scorePercent" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DbmsScenarioAttempt_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "DbmsScenario_slug_key" ON "DbmsScenario"("slug");

-- CreateIndex
CREATE INDEX "DbmsScenario_category_idx" ON "DbmsScenario"("category");

-- CreateIndex
CREATE INDEX "DbmsScenario_difficulty_idx" ON "DbmsScenario"("difficulty");

-- CreateIndex
CREATE INDEX "DbmsScenario_isPublished_idx" ON "DbmsScenario"("isPublished");

-- CreateIndex
CREATE INDEX "DbmsScenarioAttempt_userId_scenarioId_createdAt_idx" ON "DbmsScenarioAttempt"("userId", "scenarioId", "createdAt");

-- CreateIndex
CREATE INDEX "DbmsScenarioAttempt_isCorrect_idx" ON "DbmsScenarioAttempt"("isCorrect");

-- AddForeignKey
ALTER TABLE "DbmsScenarioAttempt" ADD CONSTRAINT "DbmsScenarioAttempt_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DbmsScenarioAttempt" ADD CONSTRAINT "DbmsScenarioAttempt_scenarioId_fkey" FOREIGN KEY ("scenarioId") REFERENCES "DbmsScenario"("id") ON DELETE CASCADE ON UPDATE CASCADE;

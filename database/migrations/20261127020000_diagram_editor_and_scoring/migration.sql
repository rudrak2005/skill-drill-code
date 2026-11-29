-- AlterTable
ALTER TABLE "SystemDesignCanvas"
ADD COLUMN "groupsJson" JSONB,
ADD COLUMN "notesText" TEXT,
ADD COLUMN "currentVersion" INTEGER NOT NULL DEFAULT 1;

-- CreateTable
CREATE TABLE "SystemDesignCanvasVersion" (
    "id" UUID NOT NULL,
    "canvasId" UUID NOT NULL,
    "versionNumber" INTEGER NOT NULL,
    "label" VARCHAR(140) NOT NULL,
    "nodesJson" JSONB NOT NULL,
    "edgesJson" JSONB NOT NULL,
    "groupsJson" JSONB,
    "notesText" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SystemDesignCanvasVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SystemDesignEvaluation" (
    "id" UUID NOT NULL,
    "canvasId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "designBrief" TEXT,
    "overallScore" INTEGER NOT NULL DEFAULT 0,
    "dimensionScoresJson" JSONB NOT NULL,
    "strengthsJson" JSONB NOT NULL,
    "gapsJson" JSONB NOT NULL,
    "recommendationsJson" JSONB NOT NULL,
    "providerUsed" VARCHAR(80) NOT NULL DEFAULT 'deterministic-fallback',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SystemDesignEvaluation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SystemDesignCanvasVersion_canvasId_versionNumber_idx" ON "SystemDesignCanvasVersion"("canvasId", "versionNumber");

-- CreateIndex
CREATE INDEX "SystemDesignEvaluation_canvasId_createdAt_idx" ON "SystemDesignEvaluation"("canvasId", "createdAt");

-- CreateIndex
CREATE INDEX "SystemDesignEvaluation_userId_idx" ON "SystemDesignEvaluation"("userId");

-- AddForeignKey
ALTER TABLE "SystemDesignCanvasVersion" ADD CONSTRAINT "SystemDesignCanvasVersion_canvasId_fkey" FOREIGN KEY ("canvasId") REFERENCES "SystemDesignCanvas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SystemDesignEvaluation" ADD CONSTRAINT "SystemDesignEvaluation_canvasId_fkey" FOREIGN KEY ("canvasId") REFERENCES "SystemDesignCanvas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SystemDesignEvaluation" ADD CONSTRAINT "SystemDesignEvaluation_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

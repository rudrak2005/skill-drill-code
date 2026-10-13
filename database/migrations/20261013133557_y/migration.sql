-- CreateEnum
CREATE TYPE "ProblemDifficulty" AS ENUM ('ROOKIE', 'CORE', 'ELITE', 'APEX', 'QUANTUM', 'MINDBEND');

-- CreateEnum
CREATE TYPE "ProblemStatus" AS ENUM ('DRAFT', 'IN_REVIEW', 'PUBLISHED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "ProblemVisibility" AS ENUM ('PRIVATE', 'ORGANIZATION', 'PUBLIC');

-- CreateEnum
CREATE TYPE "ProblemReviewStatus" AS ENUM ('NOT_SUBMITTED', 'PENDING', 'APPROVED', 'CHANGES_REQUESTED', 'REJECTED');

-- CreateEnum
CREATE TYPE "ProblemTestCaseVisibility" AS ENUM ('SAMPLE', 'HIDDEN');

-- CreateEnum
CREATE TYPE "ProblemLanguage" AS ENUM ('CPP', 'PYTHON', 'JAVASCRIPT', 'JAVA');

-- CreateTable
CREATE TABLE "Problem" (
    "id" UUID NOT NULL,
    "slug" VARCHAR(160) NOT NULL,
    "authorId" UUID NOT NULL,
    "organizationId" UUID,
    "visibility" "ProblemVisibility" NOT NULL DEFAULT 'PRIVATE',
    "status" "ProblemStatus" NOT NULL DEFAULT 'DRAFT',
    "reviewStatus" "ProblemReviewStatus" NOT NULL DEFAULT 'NOT_SUBMITTED',
    "publishedAt" TIMESTAMP(3),
    "archivedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "submittedAt" TIMESTAMP(3),
    "reviewedAt" TIMESTAMP(3),
    "reviewedById" UUID,
    "reviewNote" TEXT,
    "publishedVersionId" UUID,
    "reviewedVersionId" UUID,

    CONSTRAINT "Problem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProblemVersion" (
    "id" UUID NOT NULL,
    "problemId" UUID NOT NULL,
    "versionNumber" INTEGER NOT NULL,
    "title" VARCHAR(160) NOT NULL,
    "statement" TEXT NOT NULL,
    "inputFormat" TEXT NOT NULL,
    "outputFormat" TEXT NOT NULL,
    "difficulty" "ProblemDifficulty" NOT NULL,
    "timeLimitMs" INTEGER NOT NULL DEFAULT 2000,
    "memoryLimitMb" INTEGER NOT NULL DEFAULT 256,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProblemVersion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProblemConstraint" (
    "id" UUID NOT NULL,
    "problemVersionId" UUID NOT NULL,
    "label" VARCHAR(100) NOT NULL,
    "description" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "ProblemConstraint_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProblemExample" (
    "id" UUID NOT NULL,
    "problemVersionId" UUID NOT NULL,
    "input" TEXT NOT NULL,
    "output" TEXT NOT NULL,
    "explanation" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "ProblemExample_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProblemTestCase" (
    "id" UUID NOT NULL,
    "problemVersionId" UUID NOT NULL,
    "input" TEXT NOT NULL,
    "expectedOutput" TEXT NOT NULL,
    "visibility" "ProblemTestCaseVisibility" NOT NULL DEFAULT 'HIDDEN',
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "ProblemTestCase_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProblemReferenceSolution" (
    "id" UUID NOT NULL,
    "problemVersionId" UUID NOT NULL,
    "language" "ProblemLanguage" NOT NULL,
    "sourceCode" TEXT NOT NULL,
    "timeComplexity" VARCHAR(100),
    "spaceComplexity" VARCHAR(100),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProblemReferenceSolution_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProblemHint" (
    "id" UUID NOT NULL,
    "problemVersionId" UUID NOT NULL,
    "content" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProblemHint_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProblemEditorial" (
    "id" UUID NOT NULL,
    "problemVersionId" UUID NOT NULL,
    "content" TEXT NOT NULL,
    "timeComplexity" VARCHAR(100),
    "spaceComplexity" VARCHAR(100),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProblemEditorial_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProblemVersionTopic" (
    "problemVersionId" UUID NOT NULL,
    "topicId" UUID NOT NULL
);

-- CreateTable
CREATE TABLE "ProblemVersionTag" (
    "problemVersionId" UUID NOT NULL,
    "tagId" UUID NOT NULL,

    CONSTRAINT "ProblemVersionTag_pkey" PRIMARY KEY ("problemVersionId","tagId")
);

-- CreateTable
CREATE TABLE "ProblemReviewEvent" (
    "id" UUID NOT NULL,
    "problemId" UUID NOT NULL,
    "reviewerId" UUID NOT NULL,
    "decision" "ProblemReviewStatus" NOT NULL,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProblemReviewEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Problem_slug_key" ON "Problem"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "Problem_publishedVersionId_key" ON "Problem"("publishedVersionId");

-- CreateIndex
CREATE UNIQUE INDEX "Problem_reviewedVersionId_key" ON "Problem"("reviewedVersionId");

-- CreateIndex
CREATE INDEX "Problem_authorId_status_idx" ON "Problem"("authorId", "status");

-- CreateIndex
CREATE INDEX "Problem_organizationId_status_idx" ON "Problem"("organizationId", "status");

-- CreateIndex
CREATE INDEX "Problem_status_visibility_createdAt_idx" ON "Problem"("status", "visibility", "createdAt");

-- CreateIndex
CREATE INDEX "Problem_reviewStatus_createdAt_idx" ON "Problem"("reviewStatus", "createdAt");

-- CreateIndex
CREATE INDEX "ProblemVersion_problemId_createdAt_idx" ON "ProblemVersion"("problemId", "createdAt");

-- CreateIndex
CREATE INDEX "ProblemVersion_difficulty_idx" ON "ProblemVersion"("difficulty");

-- CreateIndex
CREATE UNIQUE INDEX "ProblemVersion_problemId_versionNumber_key" ON "ProblemVersion"("problemId", "versionNumber");

-- CreateIndex
CREATE INDEX "ProblemConstraint_problemVersionId_sortOrder_idx" ON "ProblemConstraint"("problemVersionId", "sortOrder");

-- CreateIndex
CREATE INDEX "ProblemExample_problemVersionId_sortOrder_idx" ON "ProblemExample"("problemVersionId", "sortOrder");

-- CreateIndex
CREATE INDEX "ProblemTestCase_problemVersionId_visibility_sortOrder_idx" ON "ProblemTestCase"("problemVersionId", "visibility", "sortOrder");

-- CreateIndex
CREATE INDEX "ProblemReferenceSolution_problemVersionId_idx" ON "ProblemReferenceSolution"("problemVersionId");

-- CreateIndex
CREATE UNIQUE INDEX "ProblemReferenceSolution_problemVersionId_language_key" ON "ProblemReferenceSolution"("problemVersionId", "language");

-- CreateIndex
CREATE INDEX "ProblemHint_problemVersionId_sortOrder_idx" ON "ProblemHint"("problemVersionId", "sortOrder");

-- CreateIndex
CREATE UNIQUE INDEX "ProblemEditorial_problemVersionId_key" ON "ProblemEditorial"("problemVersionId");

-- CreateIndex
CREATE UNIQUE INDEX "ProblemVersionTopic_problemVersionId_topicId_key" ON "ProblemVersionTopic"("problemVersionId", "topicId");

-- CreateIndex
CREATE INDEX "ProblemVersionTag_tagId_idx" ON "ProblemVersionTag"("tagId");

-- CreateIndex
CREATE INDEX "ProblemReviewEvent_problemId_createdAt_idx" ON "ProblemReviewEvent"("problemId", "createdAt");

-- CreateIndex
CREATE INDEX "ProblemReviewEvent_reviewerId_createdAt_idx" ON "ProblemReviewEvent"("reviewerId", "createdAt");

-- AddForeignKey
ALTER TABLE "Problem" ADD CONSTRAINT "Problem_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Problem" ADD CONSTRAINT "Problem_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Problem" ADD CONSTRAINT "Problem_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Problem" ADD CONSTRAINT "Problem_publishedVersionId_fkey" FOREIGN KEY ("publishedVersionId") REFERENCES "ProblemVersion"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Problem" ADD CONSTRAINT "Problem_reviewedVersionId_fkey" FOREIGN KEY ("reviewedVersionId") REFERENCES "ProblemVersion"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProblemVersion" ADD CONSTRAINT "ProblemVersion_problemId_fkey" FOREIGN KEY ("problemId") REFERENCES "Problem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProblemConstraint" ADD CONSTRAINT "ProblemConstraint_problemVersionId_fkey" FOREIGN KEY ("problemVersionId") REFERENCES "ProblemVersion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProblemExample" ADD CONSTRAINT "ProblemExample_problemVersionId_fkey" FOREIGN KEY ("problemVersionId") REFERENCES "ProblemVersion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProblemTestCase" ADD CONSTRAINT "ProblemTestCase_problemVersionId_fkey" FOREIGN KEY ("problemVersionId") REFERENCES "ProblemVersion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProblemReferenceSolution" ADD CONSTRAINT "ProblemReferenceSolution_problemVersionId_fkey" FOREIGN KEY ("problemVersionId") REFERENCES "ProblemVersion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProblemHint" ADD CONSTRAINT "ProblemHint_problemVersionId_fkey" FOREIGN KEY ("problemVersionId") REFERENCES "ProblemVersion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProblemEditorial" ADD CONSTRAINT "ProblemEditorial_problemVersionId_fkey" FOREIGN KEY ("problemVersionId") REFERENCES "ProblemVersion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProblemVersionTopic" ADD CONSTRAINT "ProblemVersionTopic_problemVersionId_fkey" FOREIGN KEY ("problemVersionId") REFERENCES "ProblemVersion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProblemVersionTopic" ADD CONSTRAINT "ProblemVersionTopic_topicId_fkey" FOREIGN KEY ("topicId") REFERENCES "Topic"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProblemVersionTag" ADD CONSTRAINT "ProblemVersionTag_problemVersionId_fkey" FOREIGN KEY ("problemVersionId") REFERENCES "ProblemVersion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProblemVersionTag" ADD CONSTRAINT "ProblemVersionTag_tagId_fkey" FOREIGN KEY ("tagId") REFERENCES "Tag"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProblemReviewEvent" ADD CONSTRAINT "ProblemReviewEvent_problemId_fkey" FOREIGN KEY ("problemId") REFERENCES "Problem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProblemReviewEvent" ADD CONSTRAINT "ProblemReviewEvent_reviewerId_fkey" FOREIGN KEY ("reviewerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "ProblemSimilarityAssessment" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "variantId" UUID NOT NULL,
    "status" VARCHAR(32) NOT NULL,
    "textSimilarity" DOUBLE PRECISION,
    "semanticSimilarity" DOUBLE PRECISION,
    "structuralSimilarity" DOUBLE PRECISION,
    "maxSimilarity" DOUBLE PRECISION,
    "parentTextSimilarity" DOUBLE PRECISION NOT NULL,
    "parentSemanticSimilarity" DOUBLE PRECISION NOT NULL,
    "parentStructuralSimilarity" DOUBLE PRECISION NOT NULL,
    "noveltyScore" DOUBLE PRECISION,
    "comparisonCount" INTEGER NOT NULL DEFAULT 0,
    "corpusDnaCount" INTEGER NOT NULL DEFAULT 0,
    "corpusVariantCount" INTEGER NOT NULL DEFAULT 0,
    "superficialRewrite" BOOLEAN NOT NULL DEFAULT FALSE,
    "summary" TEXT NOT NULL,
    "provenanceJson" TEXT NOT NULL,
    "algorithmVersion" VARCHAR(80) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ProblemSimilarityAssessment_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "ProblemSimilarityAssessment_similarity_range_check" CHECK (
      ("textSimilarity" IS NULL OR ("textSimilarity" >= 0 AND "textSimilarity" <= 100)) AND
      ("semanticSimilarity" IS NULL OR ("semanticSimilarity" >= 0 AND "semanticSimilarity" <= 100)) AND
      ("structuralSimilarity" IS NULL OR ("structuralSimilarity" >= 0 AND "structuralSimilarity" <= 100)) AND
      ("maxSimilarity" IS NULL OR ("maxSimilarity" >= 0 AND "maxSimilarity" <= 100)) AND
      ("parentTextSimilarity" >= 0 AND "parentTextSimilarity" <= 100) AND
      ("parentSemanticSimilarity" >= 0 AND "parentSemanticSimilarity" <= 100) AND
      ("parentStructuralSimilarity" >= 0 AND "parentStructuralSimilarity" <= 100) AND
      ("noveltyScore" IS NULL OR ("noveltyScore" >= 0 AND "noveltyScore" <= 100))
    )
);

CREATE TABLE "ProblemSimilarityComparison" (
    "id" UUID NOT NULL,
    "assessmentId" UUID NOT NULL,
    "referenceType" VARCHAR(24) NOT NULL,
    "referenceEntityId" UUID NOT NULL,
    "isParent" BOOLEAN NOT NULL DEFAULT FALSE,
    "textSimilarity" DOUBLE PRECISION NOT NULL,
    "semanticSimilarity" DOUBLE PRECISION NOT NULL,
    "structuralSimilarity" DOUBLE PRECISION NOT NULL,
    "compositeSimilarity" DOUBLE PRECISION NOT NULL,
    "matchedSignals" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "summary" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ProblemSimilarityComparison_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "ProblemSimilarityComparison_similarity_range_check" CHECK (
      "textSimilarity" BETWEEN 0 AND 100 AND
      "semanticSimilarity" BETWEEN 0 AND 100 AND
      "structuralSimilarity" BETWEEN 0 AND 100 AND
      "compositeSimilarity" BETWEEN 0 AND 100
    )
);

ALTER TABLE "ProblemSimilarityAssessment"
    ADD CONSTRAINT "ProblemSimilarityAssessment_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProblemSimilarityAssessment"
    ADD CONSTRAINT "ProblemSimilarityAssessment_variantId_fkey"
    FOREIGN KEY ("variantId") REFERENCES "ProblemVariant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProblemSimilarityComparison"
    ADD CONSTRAINT "ProblemSimilarityComparison_assessmentId_fkey"
    FOREIGN KEY ("assessmentId") REFERENCES "ProblemSimilarityAssessment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE INDEX "ProblemSimilarityAssessment_userId_createdAt_idx"
    ON "ProblemSimilarityAssessment"("userId", "createdAt");
CREATE INDEX "ProblemSimilarityAssessment_variantId_createdAt_idx"
    ON "ProblemSimilarityAssessment"("variantId", "createdAt");
CREATE INDEX "ProblemSimilarityAssessment_status_createdAt_idx"
    ON "ProblemSimilarityAssessment"("status", "createdAt");
CREATE INDEX "ProblemSimilarityComparison_assessmentId_compositeSimilarity_idx"
    ON "ProblemSimilarityComparison"("assessmentId", "compositeSimilarity");
CREATE UNIQUE INDEX "ProblemSimilarityComparison_assessmentId_referenceType_referenceEntityId_key"
    ON "ProblemSimilarityComparison"("assessmentId", "referenceType", "referenceEntityId");

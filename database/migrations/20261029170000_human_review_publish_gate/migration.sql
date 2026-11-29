ALTER TABLE "ProblemVariant"
    ADD COLUMN "reviewStatus" VARCHAR(24) NOT NULL DEFAULT 'NOT_SUBMITTED',
    ADD COLUMN "submittedAt" TIMESTAMP(3),
    ADD COLUMN "reviewedAt" TIMESTAMP(3),
    ADD COLUMN "publishedAt" TIMESTAMP(3);

CREATE TABLE "ProblemVariantReview" (
    "id" UUID NOT NULL,
    "variantId" UUID NOT NULL,
    "actorId" UUID NOT NULL,
    "action" VARCHAR(24) NOT NULL,
    "comment" TEXT,
    "metadataJson" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ProblemVariantReview_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "ProblemVariantReview"
    ADD CONSTRAINT "ProblemVariantReview_variantId_fkey"
    FOREIGN KEY ("variantId") REFERENCES "ProblemVariant"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ProblemVariantReview"
    ADD CONSTRAINT "ProblemVariantReview_actorId_fkey"
    FOREIGN KEY ("actorId") REFERENCES "User"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;

CREATE INDEX "ProblemVariant_reviewStatus_submittedAt_idx"
    ON "ProblemVariant"("reviewStatus", "submittedAt");
CREATE INDEX "ProblemVariantReview_variantId_createdAt_idx"
    ON "ProblemVariantReview"("variantId", "createdAt");
CREATE INDEX "ProblemVariantReview_actorId_createdAt_idx"
    ON "ProblemVariantReview"("actorId", "createdAt");

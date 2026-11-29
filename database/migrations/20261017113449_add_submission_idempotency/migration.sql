/*
  Warnings:

  - A unique constraint covering the columns `[idempotencyKey]` on the table `ProblemSubmission` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "ProblemSubmission" ADD COLUMN     "idempotencyKey" VARCHAR(100),
ADD COLUMN     "requestHash" VARCHAR(64);

-- CreateIndex
CREATE UNIQUE INDEX "ProblemSubmission_idempotencyKey_key" ON "ProblemSubmission"("idempotencyKey");

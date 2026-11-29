-- CreateTable
CREATE TABLE "ContestLeaderboardSnapshot" (
    "id" UUID NOT NULL,
    "contestId" UUID NOT NULL,
    "snapshotAt" TIMESTAMP(3) NOT NULL,
    "totalParticipants" INTEGER NOT NULL,
    "standings" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ContestLeaderboardSnapshot_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ContestLeaderboardSnapshot_contestId_snapshotAt_key" ON "ContestLeaderboardSnapshot"("contestId", "snapshotAt");

-- AddForeignKey
ALTER TABLE "ContestLeaderboardSnapshot" ADD CONSTRAINT "ContestLeaderboardSnapshot_contestId_fkey" FOREIGN KEY ("contestId") REFERENCES "Contest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

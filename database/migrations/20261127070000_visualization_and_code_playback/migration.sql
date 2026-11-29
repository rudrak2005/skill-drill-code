-- CreateTable
CREATE TABLE "CodePlaybackTrace" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "title" VARCHAR(180) NOT NULL,
    "algorithmKey" VARCHAR(80) NOT NULL,
    "code" TEXT NOT NULL,
    "inputJson" JSONB NOT NULL,
    "framesJson" JSONB NOT NULL,
    "metricsJson" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CodePlaybackTrace_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CodePlaybackTrace_userId_createdAt_idx" ON "CodePlaybackTrace"("userId", "createdAt");

-- AddForeignKey
ALTER TABLE "CodePlaybackTrace" ADD CONSTRAINT "CodePlaybackTrace_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

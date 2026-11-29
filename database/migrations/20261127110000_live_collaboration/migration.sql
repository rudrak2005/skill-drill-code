-- CreateTable
CREATE TABLE "CollaborationSession" (
    "id" UUID NOT NULL,
    "workspaceId" UUID NOT NULL,
    "hostUserId" UUID NOT NULL,
    "roomCode" VARCHAR(24) NOT NULL,
    "activeFilePath" VARCHAR(240) NOT NULL DEFAULT 'src/index.js',
    "sharedContent" TEXT NOT NULL,
    "revision" INTEGER NOT NULL DEFAULT 1,
    "participantsJson" JSONB NOT NULL,
    "status" VARCHAR(32) NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CollaborationSession_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CollaborationSession_roomCode_key" ON "CollaborationSession"("roomCode");

-- CreateIndex
CREATE INDEX "CollaborationSession_workspaceId_status_idx" ON "CollaborationSession"("workspaceId", "status");

-- AddForeignKey
ALTER TABLE "CollaborationSession" ADD CONSTRAINT "CollaborationSession_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "BrowserWorkspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

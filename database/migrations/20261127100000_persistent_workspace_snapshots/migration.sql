-- AlterTable
ALTER TABLE "BrowserWorkspace" ADD COLUMN "visibility" VARCHAR(32) NOT NULL DEFAULT 'PRIVATE';
ALTER TABLE "BrowserWorkspace" ADD COLUMN "collaboratorsJson" JSONB;

-- CreateTable
CREATE TABLE "WorkspaceSnapshot" (
    "id" UUID NOT NULL,
    "workspaceId" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "label" VARCHAR(140) NOT NULL,
    "filesJson" JSONB NOT NULL,
    "envVarsJson" JSONB,
    "activeFilePath" VARCHAR(240) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WorkspaceSnapshot_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "WorkspaceSnapshot_workspaceId_createdAt_idx" ON "WorkspaceSnapshot"("workspaceId", "createdAt");

-- AddForeignKey
ALTER TABLE "WorkspaceSnapshot" ADD CONSTRAINT "WorkspaceSnapshot_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "BrowserWorkspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

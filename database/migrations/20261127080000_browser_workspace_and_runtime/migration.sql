-- CreateTable
CREATE TABLE "BrowserWorkspace" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "name" VARCHAR(140) NOT NULL,
    "template" VARCHAR(60) NOT NULL DEFAULT 'dsa-ts',
    "filesJson" JSONB NOT NULL,
    "activeFilePath" VARCHAR(240) NOT NULL DEFAULT 'src/index.js',
    "runtimeLogsJson" JSONB NOT NULL,
    "lastBuildStatus" VARCHAR(32) NOT NULL DEFAULT 'IDLE',
    "previewHtml" TEXT,
    "terminalHistoryJson" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BrowserWorkspace_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "BrowserWorkspace_userId_updatedAt_idx" ON "BrowserWorkspace"("userId", "updatedAt");

-- AddForeignKey
ALTER TABLE "BrowserWorkspace" ADD CONSTRAINT "BrowserWorkspace_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

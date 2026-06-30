-- AlterTable
ALTER TABLE "EmailThread" ADD COLUMN     "outlookId" TEXT,
ADD COLUMN     "source" TEXT NOT NULL DEFAULT 'gmail';

-- CreateIndex
CREATE UNIQUE INDEX "EmailThread_outlookId_key" ON "EmailThread"("outlookId");

-- CreateIndex
CREATE INDEX "EmailThread_source_idx" ON "EmailThread"("source");

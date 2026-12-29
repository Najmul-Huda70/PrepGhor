-- CreateEnum
CREATE TYPE "PdfProcessingStatus" AS ENUM ('QUEUED', 'PROCESSING', 'COMPLETED', 'FAILED');

-- AlterTable
ALTER TABLE "Page" ADD COLUMN     "imageKey" TEXT;

-- CreateTable
CREATE TABLE "PdfProcessingJob" (
    "id" TEXT NOT NULL,
    "bookId" INTEGER NOT NULL,
    "uploadSessionId" TEXT NOT NULL,
    "sourcePdfKey" TEXT NOT NULL,
    "previousPdfKey" TEXT,
    "obsoleteImageKeys" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "status" "PdfProcessingStatus" NOT NULL DEFAULT 'QUEUED',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "maxAttempts" INTEGER NOT NULL DEFAULT 3,
    "error" TEXT,
    "lockedAt" TIMESTAMP(3),
    "nextTryAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "startedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PdfProcessingJob_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PdfProcessingJob_uploadSessionId_key" ON "PdfProcessingJob"("uploadSessionId");

-- CreateIndex
CREATE INDEX "PdfProcessingJob_status_nextTryAt_idx" ON "PdfProcessingJob"("status", "nextTryAt");

-- CreateIndex
CREATE INDEX "PdfProcessingJob_bookId_createdAt_idx" ON "PdfProcessingJob"("bookId", "createdAt");

-- AddForeignKey
ALTER TABLE "PdfProcessingJob" ADD CONSTRAINT "PdfProcessingJob_bookId_fkey" FOREIGN KEY ("bookId") REFERENCES "Book"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PdfProcessingJob" ADD CONSTRAINT "PdfProcessingJob_uploadSessionId_fkey" FOREIGN KEY ("uploadSessionId") REFERENCES "PdfUploadSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;

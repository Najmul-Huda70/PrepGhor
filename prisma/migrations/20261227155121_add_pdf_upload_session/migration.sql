-- CreateEnum
CREATE TYPE "PdfUploadStatus" AS ENUM ('INITIATED', 'COMPLETED', 'ABORTED', 'EXPIRED');

-- CreateTable
CREATE TABLE "PdfUploadSession" (
    "id" TEXT NOT NULL,
    "bookId" INTEGER NOT NULL,
    "userId" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "uploadId" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "fileSize" BIGINT NOT NULL,
    "status" "PdfUploadStatus" NOT NULL DEFAULT 'INITIATED',
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PdfUploadSession_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PdfUploadSession_key_key" ON "PdfUploadSession"("key");

-- CreateIndex
CREATE UNIQUE INDEX "PdfUploadSession_uploadId_key" ON "PdfUploadSession"("uploadId");

-- CreateIndex
CREATE INDEX "PdfUploadSession_bookId_status_idx" ON "PdfUploadSession"("bookId", "status");

-- CreateIndex
CREATE INDEX "PdfUploadSession_userId_idx" ON "PdfUploadSession"("userId");

-- CreateIndex
CREATE INDEX "PdfUploadSession_expiresAt_idx" ON "PdfUploadSession"("expiresAt");

-- AddForeignKey
ALTER TABLE "PdfUploadSession" ADD CONSTRAINT "PdfUploadSession_bookId_fkey" FOREIGN KEY ("bookId") REFERENCES "Book"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PdfUploadSession" ADD CONSTRAINT "PdfUploadSession_userId_fkey" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

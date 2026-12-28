-- AlterTable
ALTER TABLE "Book" ADD COLUMN     "pdfKey" TEXT,
ADD COLUMN     "pdfSize" BIGINT,
ADD COLUMN     "pdfUploadedAt" TIMESTAMP(3);

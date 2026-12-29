CREATE TYPE "AiStatus" AS ENUM ('NONE', 'QUEUED', 'PROCESSING', 'DONE', 'FAILED');
CREATE TYPE "ReviewStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');
CREATE TYPE "AiCheckStatus" AS ENUM ('PENDING', 'PROCESSING', 'PASSED', 'SUSPICIOUS', 'FAILED');

ALTER TABLE "Book" ADD COLUMN "cleanupRequestedAt" TIMESTAMP(3),
  ADD COLUMN "cleanedAt" TIMESTAMP(3), ADD COLUMN "cleanupError" TEXT;

ALTER TABLE "Page" ADD COLUMN "aiStatus" "AiStatus" NOT NULL DEFAULT 'NONE',
  ADD COLUMN "aiAttempts" INTEGER NOT NULL DEFAULT 0, ADD COLUMN "aiError" TEXT,
  ADD COLUMN "aiLockedAt" TIMESTAMP(3),
  ADD COLUMN "aiNextTryAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

ALTER TABLE "Mcq" ADD COLUMN "reviewStatus" "ReviewStatus" NOT NULL DEFAULT 'PENDING',
  ADD COLUMN "aiCheckStatus" "AiCheckStatus" NOT NULL DEFAULT 'PENDING',
  ADD COLUMN "aiCheckNote" TEXT, ADD COLUMN "aiSuggestion" JSONB,
  ADD COLUMN "aiCheckAttempts" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "aiCheckLockedAt" TIMESTAMP(3),
  ADD COLUMN "aiCheckNextTryAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ADD COLUMN "fingerprint" TEXT, ADD COLUMN "duplicateOfId" INTEGER;

-- Already published questions were accepted before this workflow existed.
UPDATE "Mcq" SET "reviewStatus" = 'APPROVED', "aiCheckStatus" = 'PASSED' WHERE "published";

ALTER TABLE "Mcq" ADD CONSTRAINT "Mcq_duplicateOfId_fkey" FOREIGN KEY ("duplicateOfId")
  REFERENCES "Mcq"("id") ON DELETE SET NULL ON UPDATE CASCADE;
CREATE INDEX "Mcq_fingerprint_idx" ON "Mcq"("fingerprint");
CREATE INDEX "Mcq_aiCheckStatus_aiCheckNextTryAt_idx" ON "Mcq"("aiCheckStatus", "aiCheckNextTryAt");

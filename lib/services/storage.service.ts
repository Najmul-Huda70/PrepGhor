import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/app/generated/prisma/client";

export const MAX_STORED_PDFS = 5;

/** PDFs in B2 plus uploads that have reserved a slot. */
export async function countPdfSlots(db: Prisma.TransactionClient = prisma) {
  const rows = await db.$queryRaw<{ count: number }[]>`
    SELECT COUNT(*)::int AS count FROM (
      SELECT "pdfKey" AS key FROM "Book" WHERE "pdfKey" IS NOT NULL
      UNION
      SELECT "key" FROM "PdfUploadSession"
        WHERE "status" = 'INITIATED' AND "expiresAt" > ${new Date()}
      UNION
      SELECT "previousPdfKey" FROM "PdfProcessingJob"
        WHERE "previousPdfKey" IS NOT NULL
    ) AS slots
  `;
  return rows[0].count;
}

/** Must run inside the transaction that creates the upload session. */
export async function assertPdfSlotAvailable(tx: Prisma.TransactionClient) {
  // Held until commit, so concurrent uploads are counted one at a time.
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(727001)`;
  if ((await countPdfSlots(tx)) >= MAX_STORED_PDFS) {
    throw new Error("PDF_STORAGE_FULL");
  }
}

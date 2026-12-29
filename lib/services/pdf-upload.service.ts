import { prisma } from "@/lib/prisma";
import { assertPdfSlotAvailable } from "@/lib/services/storage.service";

const UPLOAD_SESSION_DURATION = 3 * 60 * 60 * 1000;

export async function createPdfUploadSession(data: {
  bookId: number;
  userId: string;
  key: string;
  uploadId: string;
  fileName: string;
  fileSize: number;
}) {
  return prisma.$transaction(async (tx) => {
    // Serialize upload initialization with MCQ creation and finalization.
    const books = await tx.$queryRaw<{ id: number }[]>`
      SELECT "id"
      FROM "Book"
      WHERE "id" = ${data.bookId}
      FOR UPDATE
    `;

    if (!books[0]) {
      throw new Error("BOOK_NOT_FOUND");
    }

    const mcqCounts = await tx.$queryRaw<{ count: bigint }[]>`
      SELECT COUNT(*)::bigint AS count
      FROM "Mcq" AS mcq
      INNER JOIN "Page" AS page ON page."id" = mcq."pageId"
      WHERE page."bookId" = ${data.bookId}
    `;

    if ((mcqCounts[0]?.count ?? BigInt(0)) > BigInt(0)) {
      throw new Error("BOOK_HAS_MCQS_PDF_REPLACE_BLOCKED");
    }

    const now = new Date();

    const activeJobs = await tx.pdfProcessingJob.count({
      where: {
        bookId: data.bookId,
        status: { in: ["QUEUED", "PROCESSING"] },
      },
    });

    if (activeJobs > 0) {
      throw new Error("PDF_PROCESSING_IN_PROGRESS");
    }

    const activeSessions = await tx.pdfUploadSession.count({
      where: {
        bookId: data.bookId,
        status: "INITIATED",
        expiresAt: { gt: now },
      },
    });

    if (activeSessions > 0) {
      throw new Error("PDF_UPLOAD_ALREADY_IN_PROGRESS");
    }

    await assertPdfSlotAvailable(tx);

    return tx.pdfUploadSession.create({
      data: {
        bookId: data.bookId,
        userId: data.userId,
        key: data.key,
        uploadId: data.uploadId,
        fileName: data.fileName,
        fileSize: BigInt(data.fileSize),
        expiresAt: new Date(Date.now() + UPLOAD_SESSION_DURATION),
      },
    });
  });
}

export async function getActivePdfUploadSession({
  uploadId,
  key,
  userId,
}: {
  uploadId: string;
  key: string;
  userId: string;
}) {
  return prisma.pdfUploadSession.findFirst({
    where: {
      uploadId,
      key,
      userId,
      status: "INITIATED",
      expiresAt: {
        gt: new Date(),
      },
    },
  });
}

export async function markPdfUploadSessionCompleted(id: string) {
  return prisma.pdfUploadSession.updateMany({
    where: {
      id,
      status: "INITIATED",
      expiresAt: {
        gt: new Date(),
      },
    },
    data: {
      status: "COMPLETED",
    },
  });
}

export async function markPdfUploadSessionAborted(id: string) {
  return prisma.pdfUploadSession.updateMany({
    where: {
      id,
      status: "INITIATED",
    },
    data: {
      status: "ABORTED",
    },
  });
}

export async function finalizePdfUploadSession(data: {
  sessionId: string;
  userId: string;
  pdfSize: bigint;
}) {
  return prisma.$transaction(async (tx) => {
    const now = new Date();

    const uploadSession = await tx.pdfUploadSession.findFirst({
      where: {
        id: data.sessionId,
        userId: data.userId,
        status: "INITIATED",
        expiresAt: { gt: now },
      },
    });

    if (!uploadSession) {
      throw new Error("UPLOAD_SESSION_NOT_ACTIVE");
    }

    // Lock the Book row. MCQ creation takes the same lock, so it cannot
    // race between this check and the old Page records being removed.
    const books = await tx.$queryRaw<
      { pdfKey: string | null }[]
    >`
      SELECT "pdfKey"
      FROM "Book"
      WHERE "id" = ${uploadSession.bookId}
      FOR UPDATE
    `;

    const book = books[0];

    if (!book) {
      throw new Error("BOOK_NOT_FOUND");
    }

    const mcqCounts = await tx.$queryRaw<{ count: bigint }[]>`
      SELECT COUNT(*)::bigint AS count
      FROM "Mcq" AS mcq
      INNER JOIN "Page" AS page ON page."id" = mcq."pageId"
      WHERE page."bookId" = ${uploadSession.bookId}
    `;

    if ((mcqCounts[0]?.count ?? BigInt(0)) > BigInt(0)) {
      throw new Error("BOOK_HAS_MCQS_PDF_REPLACE_BLOCKED");
    }

    const activeJobs = await tx.pdfProcessingJob.count({
      where: {
        bookId: uploadSession.bookId,
        status: { in: ["QUEUED", "PROCESSING"] },
      },
    });

    if (activeJobs > 0) {
      throw new Error("PDF_PROCESSING_IN_PROGRESS");
    }

    // No MCQs exist, so deleting old Page records cannot cascade-delete
    // MCQ data. Their image objects are cleaned after the new job succeeds.
    const oldPages = await tx.page.findMany({
      where: { bookId: uploadSession.bookId },
      select: { imageKey: true },
    });

    const obsoleteImageKeys = oldPages.flatMap((page) =>
      page.imageKey ? [page.imageKey] : []
    );

    await tx.page.deleteMany({
      where: { bookId: uploadSession.bookId },
    });

    await tx.book.update({
      where: { id: uploadSession.bookId },
      data: {
        pdfKey: uploadSession.key,
        pdfSize: data.pdfSize,
        pdfUploadedAt: now,
      },
    });

    const updated = await tx.pdfUploadSession.updateMany({
      where: {
        id: uploadSession.id,
        userId: data.userId,
        status: "INITIATED",
        expiresAt: { gt: now },
      },
      data: { status: "COMPLETED" },
    });

    if (updated.count !== 1) {
      throw new Error("UPLOAD_SESSION_NOT_ACTIVE");
    }

    const processingJob = await tx.pdfProcessingJob.create({
      data: {
        bookId: uploadSession.bookId,
        uploadSessionId: uploadSession.id,
        sourcePdfKey: uploadSession.key,
        previousPdfKey:
          book.pdfKey && book.pdfKey !== uploadSession.key
            ? book.pdfKey
            : null,
        obsoleteImageKeys,
      },
      select: { id: true },
    });

    return {
      bookId: uploadSession.bookId,
      newPdfKey: uploadSession.key,
      previousPdfKey: book.pdfKey,
      processingJobId: processingJob.id,
      obsoleteImageKeys,
    };
  });
}

export async function getPdfUploadSessionForCompletion({
  sessionId,
  key,
  uploadId,
  userId,
}: {
  sessionId: string;
  key: string;
  uploadId: string;
  userId: string;
}) {
  return prisma.pdfUploadSession.findFirst({
    where: {
      id: sessionId,
      key,
      uploadId,
      userId,
    },
    include: {
      book: {
        select: {
          pdfKey: true,
        },
      },
    },
  });
}

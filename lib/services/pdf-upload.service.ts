
import { prisma } from "@/lib/prisma";

const UPLOAD_SESSION_DURATION = 24 * 60 * 60 * 1000;

export async function createPdfUploadSession(data: {
  bookId: number;
  userId: string;
  key: string;
  uploadId: string;
  fileName: string;
  fileSize: number;
}) {
  return prisma.pdfUploadSession.create({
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

    const book = await tx.book.findUnique({
      where: { id: uploadSession.bookId },
      select: { pdfKey: true },
    });

    if (!book) {
      throw new Error("BOOK_NOT_FOUND");
    }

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
      data: {
        status: "COMPLETED",
      },
    });

    if (updated.count !== 1) {
      throw new Error("UPLOAD_SESSION_NOT_ACTIVE");
    }

    return {
      previousPdfKey: book.pdfKey,
      newPdfKey: uploadSession.key,
      bookId: uploadSession.bookId,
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
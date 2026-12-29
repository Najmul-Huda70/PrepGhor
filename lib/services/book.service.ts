import { prisma } from "@/lib/prisma";
import { deleteFile } from "@/lib/storage/b2";

export async function getBooks(subjectId?: number) {
  const books = await prisma.book.findMany({
    where: subjectId ? { subjectId } : undefined,
    orderBy: { createdAt: "desc" },
    include: {
      subject: { select: { id: true, name: true } },
      _count: { select: { pages: true } },
    },
  });

  return books.map(({ pdfKey, pdfSize, ...book }) => ({
    ...book,
    hasPdf: Boolean(pdfKey),
    pdfSize: pdfSize?.toString() ?? null,
  }));
}

export async function getBookById(id: number) {
  return prisma.book.findUnique({
    where: { id },
    include: {
      subject: { select: { id: true, name: true } },
      pages: {
        orderBy: { number: "asc" },
        select: { id: true, number: true, status: true },
      },
    },
  });
}

/** JSON-safe book without the storage key. */
export function toPublicBook<T extends { pdfKey: string | null; pdfSize: bigint | null }>(book: T) {
  const { pdfKey, pdfSize, ...rest } = book;
  return { ...rest, hasPdf: Boolean(pdfKey), pdfSize: pdfSize?.toString() ?? null };
}

export async function createBook(data: {
  subjectId: number;
  title: string;
  author?: string | null;
  edition?: string | null;
}) {
  return prisma.book.create({
    data,
    include: { subject: { select: { id: true, name: true } } },
  });
}

export async function updateBook(
  id: number,
  data: {
    subjectId?: number;
    title?: string;
    author?: string | null;
    edition?: string | null;
  }
) {
  return prisma.book.update({
    where: { id },
    data,
    include: { subject: { select: { id: true, name: true } } },
  });
}

/** Removes the book's files from B2 first, so deleting never leaves orphans. */
export async function deleteBook(id: number) {
  const book = await prisma.book.findUnique({
    where: { id },
    include: {
      pages: { select: { imageKey: true } },
      processingJobs: true,
      uploadSessions: { where: { status: "INITIATED" } },
    },
  });

  const busy =
    book &&
    (book.uploadSessions.length > 0 ||
      book.processingJobs.some(
        (j) =>
          j.status === "QUEUED" ||
          j.status === "PROCESSING" ||
          j.previousPdfKey ||
          j.obsoleteImageKeys.length > 0 ||
          (j.status === "FAILED" && !j.failedImagesCleanedAt)
      ));
  if (busy) throw new Error("BOOK_BUSY");

  if (book) {
    const keys = [book.pdfKey, ...book.pages.map((p) => p.imageKey)];
    for (const key of keys) if (key) await deleteFile(key);
  }

  return prisma.book.delete({ where: { id } });
}

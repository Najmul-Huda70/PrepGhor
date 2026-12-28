import { prisma } from "@/lib/prisma";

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
        include: {
          _count: { select: { mcqs: true } },
        },
      },
    },
  });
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

export async function deleteBook(id: number) {
  return prisma.book.delete({ where: { id } });
}

export async function updateBookPdf(
  id: number,
  data: {
    pdfKey: string;
    pdfSize: bigint;
    pdfUploadedAt: Date;
  }
) {
  return prisma.book.update({
    where: { id },
    data: {
      pdfKey: data.pdfKey,
      pdfSize: data.pdfSize,
      pdfUploadedAt: data.pdfUploadedAt,
    },
    select: {
      id: true,
      title: true,
      pdfKey: true,
      pdfSize: true,
      pdfUploadedAt: true,
    },
  });
}
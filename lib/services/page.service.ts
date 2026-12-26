import { prisma } from "@/lib/prisma";
import type { PageStatus } from "@/app/generated/prisma/client";

export async function getPages(filters?: {
  bookId?: number;
  status?: PageStatus;
}) {
  return prisma.page.findMany({
    where: {
      ...(filters?.bookId ? { bookId: filters.bookId } : {}),
      ...(filters?.status ? { status: filters.status } : {}),
    },
    orderBy: [{ bookId: "asc" }, { number: "asc" }],
    include: {
      book: { select: { id: true, title: true } },
      _count: { select: { mcqs: true } },
    },
  });
}

export async function getPageById(id: number) {
  return prisma.page.findUnique({
    where: { id },
    include: {
      book: { select: { id: true, title: true, subjectId: true } },
      mcqs: {
        orderBy: { questionNo: "asc" },
        include: {
          options: { orderBy: { sortOrder: "asc" } },
          examTags: { include: { examTag: true } },
        },
      },
    },
  });
}

export async function createPage(data: {
  bookId: number;
  number: number;
  imageUrl: string;
  publicId: string;
  status?: PageStatus;
  createdById?: string;
}) {
  return prisma.page.create({
    data,
    include: { book: { select: { id: true, title: true } } },
  });
}

export async function updatePage(
  id: number,
  data: {
    number?: number;
    imageUrl?: string;
    status?: PageStatus;
    error?: string | null;
    attempts?: number;
  }
) {
  return prisma.page.update({
    where: { id },
    data,
  });
}

export async function deletePage(id: number) {
  return prisma.page.delete({ where: { id } });
}

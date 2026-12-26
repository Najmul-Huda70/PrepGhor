import { prisma } from "@/lib/prisma";

export async function getSubjects() {
  return prisma.subject.findMany({
    orderBy: { name: "asc" },
    include: {
      _count: {
        select: { topics: true, books: true },
      },
    },
  });
}

export async function getSubjectById(id: number) {
  return prisma.subject.findUnique({
    where: { id },
    include: {
      topics: { orderBy: { name: "asc" } },
      books: { orderBy: { createdAt: "desc" } },
    },
  });
}

export async function createSubject(name: string) {
  return prisma.subject.create({
    data: { name },
  });
}

export async function updateSubject(id: number, name: string) {
  return prisma.subject.update({
    where: { id },
    data: { name },
  });
}

export async function deleteSubject(id: number) {
  return prisma.subject.delete({ where: { id } });
}

import { prisma } from "@/lib/prisma";

export async function getExamTags() {
  return prisma.examTag.findMany({
    orderBy: [{ year: "desc" }, { name: "asc" }],
    include: {
      _count: { select: { mcqTags: true } },
    },
  });
}

export async function getExamTagById(id: number) {
  return prisma.examTag.findUnique({
    where: { id },
    include: {
      _count: { select: { mcqTags: true } },
    },
  });
}

export async function createExamTag(data: { name: string; year?: number | null }) {
  return prisma.examTag.create({
    data: {
      name: data.name,
      year: data.year ?? null,
    },
    include: {
      _count: { select: { mcqTags: true } },
    },
  });
}

export async function updateExamTag(
  id: number,
  data: { name?: string; year?: number | null }
) {
  return prisma.examTag.update({
    where: { id },
    data: {
      ...(data.name !== undefined ? { name: data.name } : {}),
      ...(data.year !== undefined ? { year: data.year ?? null } : {}),
    },
    include: {
      _count: { select: { mcqTags: true } },
    },
  });
}

export async function deleteExamTag(id: number) {
  return prisma.examTag.delete({ where: { id } });
}

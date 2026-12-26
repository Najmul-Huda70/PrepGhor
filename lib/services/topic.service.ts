import { prisma } from "@/lib/prisma";

export async function getTopics(subjectId?: number) {
  return prisma.topic.findMany({
    where: subjectId ? { subjectId } : undefined,
    orderBy: [{ subjectId: "asc" }, { name: "asc" }],
    include: {
      subject: { select: { id: true, name: true } },
      _count: { select: { mcqs: true } },
    },
  });
}

export async function getTopicById(id: number) {
  return prisma.topic.findUnique({
    where: { id },
    include: {
      subject: { select: { id: true, name: true } },
      _count: { select: { mcqs: true } },
    },
  });
}

export async function createTopic(data: { subjectId: number; name: string }) {
  return prisma.topic.create({ data });
}

export async function updateTopic(
  id: number,
  data: { subjectId?: number; name?: string }
) {
  return prisma.topic.update({
    where: { id },
    data,
  });
}

export async function deleteTopic(id: number) {
  return prisma.topic.delete({ where: { id } });
}

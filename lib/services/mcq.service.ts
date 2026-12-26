import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/app/generated/prisma/client";

export type McqFilters = {
  topicId?: number;
  subjectId?: number;
  pageId?: number;
  examTagId?: number;
  published?: boolean;
  needsReview?: boolean;
  page?: number;
  limit?: number;
};

export async function getMcqs(filters: McqFilters = {}) {
  const page = Math.max(1, filters.page ?? 1);
  const limit = Math.min(100, Math.max(1, filters.limit ?? 20));
  const skip = (page - 1) * limit;

  const where: Prisma.McqWhereInput = {
    ...(filters.topicId ? { topicId: filters.topicId } : {}),
    ...(filters.subjectId ? { topic: { subjectId: filters.subjectId } } : {}),
    ...(filters.pageId ? { pageId: filters.pageId } : {}),
    ...(filters.published !== undefined ? { published: filters.published } : {}),
    ...(filters.needsReview !== undefined
      ? { needsReview: filters.needsReview }
      : {}),
    ...(filters.examTagId
      ? { examTags: { some: { examTagId: filters.examTagId } } }
      : {}),
  };

  const [items, total] = await prisma.$transaction([
    prisma.mcq.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: "desc" },
      include: {
        topic: {
          select: {
            id: true,
            name: true,
            subject: { select: { id: true, name: true } },
          },
        },
        options: { orderBy: { sortOrder: "asc" } },
        examTags: { include: { examTag: true } },
      },
    }),
    prisma.mcq.count({ where }),
  ]);

  return {
    items,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

export async function getMcqById(id: number) {
  return prisma.mcq.findUnique({
    where: { id },
    include: {
      page: { select: { id: true, number: true, bookId: true, imageUrl: true } },
      topic: {
        select: {
          id: true,
          name: true,
          subject: { select: { id: true, name: true } },
        },
      },
      options: { orderBy: { sortOrder: "asc" } },
      examTags: { include: { examTag: true } },
    },
  });
}

type OptionInput = {
  sortOrder: number;
  label: string;
  text: string;
  isCorrect: boolean;
  isBookAnswer: boolean;
  isAiAnswer: boolean;
};

export async function createMcq(data: {
  pageId: number;
  topicId: number;
  questionNo: string;
  question: string;
  explanation?: string | null;
  needsReview?: boolean;
  published?: boolean;
  note?: string | null;
  reviewedById?: string;
  options: OptionInput[];
  examTagIds?: number[];
}) {
  const uniqueTagIds = data.examTagIds
    ? Array.from(new Set(data.examTagIds))
    : [];

  return prisma.mcq.create({
    data: {
      pageId: data.pageId,
      topicId: data.topicId,
      questionNo: data.questionNo,
      question: data.question,
      explanation: data.explanation ?? null,
      needsReview: data.needsReview ?? false,
      published: data.published ?? false,
      note: data.note ?? null,
      reviewedById: data.reviewedById ?? null,
      options: {
        create: data.options,
      },
      ...(uniqueTagIds.length > 0
        ? {
            examTags: {
              create: uniqueTagIds.map((examTagId) => ({ examTagId })),
            },
          }
        : {}),
    },
    include: {
      options: { orderBy: { sortOrder: "asc" } },
      examTags: { include: { examTag: true } },
    },
  });
}

export async function updateMcq(
  id: number,
  data: {
    pageId?: number;
    topicId?: number;
    questionNo?: string;
    question?: string;
    explanation?: string | null;
    needsReview?: boolean;
    published?: boolean;
    note?: string | null;
    reviewedById?: string;
    options?: OptionInput[];
    examTagIds?: number[];
  }
) {
  return prisma.$transaction(async (tx) => {
    const { options, examTagIds, ...mcqFields } = data;

    if (options) {
      await tx.mcqOption.deleteMany({ where: { mcqId: id } });
      await tx.mcqOption.createMany({
        data: options.map((opt) => ({ ...opt, mcqId: id })),
      });
    }

    if (examTagIds !== undefined) {
      await tx.mcqExamTag.deleteMany({ where: { mcqId: id } });
      const uniqueTagIds = Array.from(new Set(examTagIds));
      if (uniqueTagIds.length > 0) {
        await tx.mcqExamTag.createMany({
          data: uniqueTagIds.map((examTagId) => ({ mcqId: id, examTagId })),
        });
      }
    }

    return tx.mcq.update({
      where: { id },
      data: mcqFields,
      include: {
        options: { orderBy: { sortOrder: "asc" } },
        examTags: { include: { examTag: true } },
      },
    });
  });
}

export async function deleteMcq(id: number) {
  return prisma.mcq.delete({ where: { id } });
}

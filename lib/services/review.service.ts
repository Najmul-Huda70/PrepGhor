import { prisma } from "@/lib/prisma";

export type ReviewAction = "approve" | "reject" | "recheck";

export async function reviewMcq(id: number, action: ReviewAction, userId: string) {
  return prisma.$transaction(async (tx) => {
    const mcq = await tx.mcq.findUnique({ where: { id }, include: { options: true } });
    if (!mcq) throw new Error("MCQ_NOT_FOUND");

    if (action === "approve" && mcq.options.filter((o) => o.isCorrect).length !== 1) {
      throw new Error("NO_CORRECT_ANSWER");
    }

    return tx.mcq.update({
      where: { id },
      data:
        action === "approve"
          ? { reviewStatus: "APPROVED", needsReview: false, reviewedById: userId }
          : action === "reject"
            ? { reviewStatus: "REJECTED", published: false, reviewedById: userId }
            : {
                reviewStatus: "PENDING",
                published: false,
                aiCheckStatus: "PENDING",
                aiCheckAttempts: 0,
                aiCheckNote: null,
                aiCheckNextTryAt: new Date(),
              },
    });
  });
}

/** Publishes every approved MCQ of a book. */
export async function publishBook(bookId: number) {
  const { count } = await prisma.mcq.updateMany({
    where: { page: { bookId }, reviewStatus: "APPROVED", published: false },
    data: { published: true },
  });
  return count;
}

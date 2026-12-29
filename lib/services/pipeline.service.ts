import { prisma } from "@/lib/prisma";
import { countPdfSlots, MAX_STORED_PDFS } from "@/lib/services/storage.service";

/** Queues MCQ extraction for new or failed pages, and re-queues failed checks. */
export async function queueGeneration(bookId: number) {
  const pages = await prisma.page.updateMany({
    where: { bookId, status: "DONE", imageKey: { not: null }, aiStatus: { in: ["NONE", "FAILED"] } },
    data: { aiStatus: "QUEUED", aiAttempts: 0, aiError: null, aiNextTryAt: new Date() },
  });
  const checks = await prisma.mcq.updateMany({
    where: { page: { bookId }, aiCheckStatus: "FAILED" },
    data: { aiCheckStatus: "PENDING", aiCheckAttempts: 0, aiCheckNextTryAt: new Date() },
  });
  return { pages: pages.count, checks: checks.count };
}

export async function retryProcessing(bookId: number) {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT "id" FROM "Book" WHERE "id" = ${bookId} FOR UPDATE`;
    const book = await tx.book.findUnique({ where: { id: bookId } });
    const job = await tx.pdfProcessingJob.findFirst({
      where: { bookId },
      orderBy: { createdAt: "desc" },
    });
    if (!job || job.status !== "FAILED" || job.sourcePdfKey !== book?.pdfKey) {
      throw new Error("NOTHING_TO_RETRY");
    }
    await tx.pdfProcessingJob.update({
      where: { id: job.id },
      data: {
        status: "QUEUED",
        attempts: 0,
        error: null,
        nextTryAt: new Date(),
        failedImagesCleanedAt: null,
      },
    });
  });
}

export async function getDashboard() {
  const [books, pages, mcqs, slots] = await Promise.all([
    prisma.book.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        subject: { select: { name: true } },
        processingJobs: { orderBy: { createdAt: "desc" }, take: 1 },
      },
    }),
    prisma.page.findMany({ select: { bookId: true, status: true, aiStatus: true, imageKey: true } }),
    prisma.mcq.findMany({
      select: {
        reviewStatus: true,
        aiCheckStatus: true,
        published: true,
        page: { select: { bookId: true } },
      },
    }),
    countPdfSlots(),
  ]);

  const rows = books.map((book) => {
    const p = pages.filter((x) => x.bookId === book.id);
    const m = mcqs.filter((x) => x.page.bookId === book.id);
    const job = book.processingJobs[0];
    const active = m.filter((x) => x.reviewStatus !== "REJECTED");
    const published = m.filter((x) => x.published).length;
    const allPublished = active.length > 0 && active.every((x) => x.published);
    const hasFiles = Boolean(book.pdfKey) || p.some((x) => x.imageKey);

    return {
      id: book.id,
      title: book.title,
      subject: book.subject.name,
      hasPdf: Boolean(book.pdfKey),
      processing: job?.status ?? null,
      processingError: job?.status === "FAILED" ? job.error : null,
      pages: p.length,
      aiDone: p.filter((x) => x.aiStatus === "DONE").length,
      aiActive: p.filter((x) => x.aiStatus === "QUEUED" || x.aiStatus === "PROCESSING").length,
      aiFailed: p.filter((x) => x.aiStatus === "FAILED").length,
      mcqs: m.length,
      checked: m.filter((x) => x.aiCheckStatus === "PASSED" || x.aiCheckStatus === "SUSPICIOUS").length,
      suspicious: m.filter((x) => x.aiCheckStatus === "SUSPICIOUS").length,
      checkFailed: m.filter((x) => x.aiCheckStatus === "FAILED").length,
      reviewed: m.filter((x) => x.reviewStatus !== "PENDING").length,
      approvedUnpublished: m.filter((x) => x.reviewStatus === "APPROVED" && !x.published).length,
      published,
      allPublished,
      // The worker checks these conditions again before deleting anything.
      canCleanup:
        hasFiles &&
        allPublished &&
        job?.status === "COMPLETED" &&
        p.every((x) => x.aiStatus === "DONE"),
      cleanup: book.cleanedAt
        ? "DONE"
        : book.cleanupRequestedAt
          ? "QUEUED"
          : book.cleanupError
            ? "FAILED"
            : "NOT_STARTED",
      cleanupError: book.cleanupError,
    };
  });

  return {
    totalBooks: books.length,
    storage: { used: slots, limit: MAX_STORED_PDFS },
    publishedMcqs: mcqs.filter((x) => x.published).length,
    books: rows,
  };
}

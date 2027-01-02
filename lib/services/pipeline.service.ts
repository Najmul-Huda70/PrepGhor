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
        subject: { select: { id: true, name: true } },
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
    const reviewed = m.filter((x) => x.reviewStatus !== "PENDING").length;
    const pendingReview = m.filter((x) => x.reviewStatus === "PENDING").length;
    const rejected = m.filter((x) => x.reviewStatus === "REJECTED").length;
    const approvedUnpublished = m.filter((x) => x.reviewStatus === "APPROVED" && !x.published).length;
    const suspicious = m.filter((x) => x.aiCheckStatus === "SUSPICIOUS").length;
    const checkFailed = m.filter((x) => x.aiCheckStatus === "FAILED").length;
    const checked = m.filter((x) => x.aiCheckStatus === "PASSED" || x.aiCheckStatus === "SUSPICIOUS").length;
    const aiDone = p.filter((x) => x.aiStatus === "DONE").length;
    const aiActive = p.filter((x) => x.aiStatus === "QUEUED" || x.aiStatus === "PROCESSING").length;
    const aiFailed = p.filter((x) => x.aiStatus === "FAILED").length;

    return {
      id: book.id,
      subjectId: book.subjectId,
      title: book.title,
      author: book.author,
      edition: book.edition,
      subject: book.subject.name,
      hasPdf: Boolean(book.pdfKey),
      pdfSize: book.pdfSize?.toString() ?? null,
      processing: job?.status ?? null,
      processingError: job?.status === "FAILED" ? job.error : null,
      pages: p.length,
      aiDone,
      aiActive,
      aiFailed,
      mcqs: m.length,
      checked,
      suspicious,
      checkFailed,
      reviewed,
      pendingReview,
      rejected,
      approvedUnpublished,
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

  const totalPages = pages.length;
  const pagesRead = pages.filter((x) => x.status === "DONE").length;
  const pagesGenerated = pages.filter((x) => x.aiStatus === "DONE").length;
  const totalMcqs = mcqs.length;
  const reviewedMcqs = mcqs.filter((x) => x.reviewStatus !== "PENDING").length;
  const publishedMcqs = mcqs.filter((x) => x.published).length;
  const waitingForReview = mcqs.filter((x) => x.reviewStatus === "PENDING").length;
  const suspiciousMcqs = mcqs.filter((x) => x.aiCheckStatus === "SUSPICIOUS").length;
  const approvedUnpublishedMcqs = mcqs.filter(
    (x) => x.reviewStatus === "APPROVED" && !x.published
  ).length;
  const failedPdfs = rows.filter((r) => r.processing === "FAILED").length;

  const pct = (part: number, whole: number) =>
    whole > 0 ? Math.min(100, Math.round((part / whole) * 100)) : 0;

  return {
    totalBooks: books.length,
    storage: { used: slots, limit: MAX_STORED_PDFS },
    publishedMcqs,
    waitingForReview,
    suspiciousMcqs,
    approvedUnpublishedMcqs,
    failedPdfs,
    totalMcqs,
    pipeline: {
      pagesRead: pct(pagesRead, totalPages),
      mcqsGenerated: pct(pagesGenerated, totalPages),
      reviewed: pct(reviewedMcqs, totalMcqs),
      published: pct(publishedMcqs, totalMcqs),
    },
    books: rows,
  };
}

export async function getBookOverview(bookId: number) {
  const book = await prisma.book.findUnique({
    where: { id: bookId },
    include: {
      subject: { select: { id: true, name: true } },
      processingJobs: { orderBy: { createdAt: "desc" }, take: 1 },
      pages: {
        orderBy: { number: "asc" },
        select: { id: true, number: true, status: true, aiStatus: true, imageKey: true },
      },
    },
  });

  if (!book) return null;

  const mcqs = await prisma.mcq.findMany({
    where: { page: { bookId } },
    select: {
      topicId: true,
      reviewStatus: true,
      aiCheckStatus: true,
      published: true,
      topic: { select: { id: true, name: true } },
    },
  });

  const job = book.processingJobs[0];
  const active = mcqs.filter((m) => m.reviewStatus !== "REJECTED");
  const allPublished = active.length > 0 && active.every((m) => m.published);
  const hasFiles = Boolean(book.pdfKey) || book.pages.some((p) => p.imageKey);

  const topicMap = new Map<number, { id: number; name: string; toReview: number; total: number }>();
  for (const mcq of mcqs) {
    const existing = topicMap.get(mcq.topic.id) ?? {
      id: mcq.topic.id,
      name: mcq.topic.name,
      toReview: 0,
      total: 0,
    };
    existing.total += 1;
    if (mcq.reviewStatus === "PENDING") existing.toReview += 1;
    topicMap.set(mcq.topic.id, existing);
  }

  const topics = Array.from(topicMap.values()).sort(
    (a, b) => b.toReview - a.toReview || a.name.localeCompare(b.name)
  );

  return {
    id: book.id,
    title: book.title,
    author: book.author,
    edition: book.edition,
    subjectId: book.subjectId,
    subject: book.subject.name,
    hasPdf: Boolean(book.pdfKey),
    pdfSize: book.pdfSize?.toString() ?? null,
    pdfUploadedAt: book.pdfUploadedAt?.toISOString() ?? null,
    cleanedAt: book.cleanedAt?.toISOString() ?? null,
    processing: job?.status ?? null,
    processingError: job?.status === "FAILED" ? job.error : null,
    pagesCount: book.pages.length,
    pages: book.pages.map((p) => ({
      id: p.id,
      number: p.number,
      status: p.status,
      aiStatus: p.aiStatus,
      hasImage: Boolean(p.imageKey),
    })),
    aiDone: book.pages.filter((p) => p.aiStatus === "DONE").length,
    aiActive: book.pages.filter((p) => p.aiStatus === "QUEUED" || p.aiStatus === "PROCESSING").length,
    aiFailed: book.pages.filter((p) => p.aiStatus === "FAILED").length,
    stats: {
      total: mcqs.length,
      toReview: mcqs.filter((m) => m.reviewStatus === "PENDING").length,
      approvedUnpublished: mcqs.filter((m) => m.reviewStatus === "APPROVED" && !m.published).length,
      published: mcqs.filter((m) => m.published).length,
      rejected: mcqs.filter((m) => m.reviewStatus === "REJECTED").length,
      recheckNeeded: mcqs.filter(
        (m) => m.aiCheckStatus === "SUSPICIOUS" || m.aiCheckStatus === "FAILED"
      ).length,
      checkFailed: mcqs.filter((m) => m.aiCheckStatus === "FAILED").length,
    },
    allPublished,
    canCleanup:
      hasFiles &&
      allPublished &&
      job?.status === "COMPLETED" &&
      book.pages.every((p) => p.aiStatus === "DONE"),
    cleanup: book.cleanedAt
      ? "DONE"
      : book.cleanupRequestedAt
        ? "QUEUED"
        : book.cleanupError
          ? "FAILED"
          : "NOT_STARTED",
    cleanupError: book.cleanupError,
    topics,
  };
}

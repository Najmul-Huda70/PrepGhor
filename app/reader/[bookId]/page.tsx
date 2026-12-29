import { notFound, redirect } from "next/navigation";
import PdfReader from "@/components/reader/PdfReader";
import { prisma } from "@/lib/prisma";
import { requireAuthPage } from "@/lib/rbac";

type ReaderPageProps = {
  params: Promise<{ bookId: string }>;
};

export default async function ReaderPage({ params }: ReaderPageProps) {
  await requireAuthPage();

  const { bookId: rawBookId } = await params;
  const bookId = Number(rawBookId);

  if (!Number.isSafeInteger(bookId) || bookId <= 0) {
    notFound();
  }

  const book = await prisma.book.findUnique({
    where: { id: bookId },
    select: {
      id: true,
      title: true,
      cleanedAt: true,
      pages: {
        where: {
          status: "DONE",
          imageKey: { not: null },
        },
        orderBy: { number: "asc" },
        select: {
          id: true,
          number: true,
        },
      },
      processingJobs: {
        orderBy: { createdAt: "desc" },
        take: 1,
        select: {
          status: true,
        },
      },
    },
  });

  if (!book) {
    notFound();
  }

  // Page images are gone after cleanup; the published MCQs remain.
  if (book.cleanedAt) redirect(`/practice/${book.id}`);

  return (
    <PdfReader
      bookId={book.id}
      title={book.title}
      pages={book.pages}
      processingStatus={book.processingJobs[0]?.status ?? null}
    />
  );
}

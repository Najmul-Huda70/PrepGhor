import { notFound } from "next/navigation";
import ReviewPanel from "@/components/dashboard/ReviewPanel";
import { requireRolePage } from "@/lib/rbac";
import { parseIntId } from "@/lib/api-response";
import { prisma } from "@/lib/prisma";

export default async function ReviewPage({
  params,
  searchParams,
}: {
  params: Promise<{ bookId: string }>;
  searchParams: Promise<{
    topicId?: string;
    pageId?: string;
    view?: string;
    status?: string;
    aiCheckStatus?: string;
  }>;
}) {
  await requireRolePage(["ADMIN", "MODERATOR"], "/dashboard");
  const id = parseIntId((await params).bookId);
  if (!id) notFound();

  const book = await prisma.book.findUnique({
    where: { id },
    select: {
      id: true,
      title: true,
      subjectId: true,
      pages: {
        orderBy: { number: "asc" },
        select: { id: true, number: true, status: true, imageKey: true },
      },
    },
  });
  if (!book) notFound();

  const sp = await searchParams;

  return (
    <ReviewPanel
      bookId={book.id}
      bookTitle={book.title}
      subjectId={book.subjectId}
      bookPages={book.pages.map((p) => ({
        id: p.id,
        number: p.number,
        hasImage: p.status === "DONE" && Boolean(p.imageKey),
      }))}
      initialTopicId={sp.topicId ? parseIntId(sp.topicId) ?? undefined : undefined}
      initialPageId={sp.pageId ? parseIntId(sp.pageId) ?? undefined : undefined}
      initialView={sp.view === "page" || sp.pageId ? "page" : "topic"}
      initialStatus={sp.status ?? ""}
      initialAiCheckStatus={sp.aiCheckStatus ?? ""}
    />
  );
}

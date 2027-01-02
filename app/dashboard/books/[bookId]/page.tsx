import { notFound } from "next/navigation";
import BookDetailClient from "@/components/dashboard/BookDetailClient";
import { requireRolePage } from "@/lib/rbac";
import { parseIntId } from "@/lib/api-response";
import { prisma } from "@/lib/prisma";

export default async function BookDetailPage({
  params,
}: {
  params: Promise<{ bookId: string }>;
}) {
  const session = await requireRolePage(["ADMIN", "MODERATOR"], "/dashboard");
  const bookId = parseIntId((await params).bookId);
  if (!bookId) notFound();

  const exists = await prisma.book.findUnique({
    where: { id: bookId },
    select: { id: true },
  });
  if (!exists) notFound();

  return (
    <BookDetailClient
      bookId={bookId}
      isAdmin={session.user.role === "ADMIN"}
    />
  );
}

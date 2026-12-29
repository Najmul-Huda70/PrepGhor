import Link from "next/link";
import { notFound } from "next/navigation";
import ReviewPanel from "@/components/dashboard/ReviewPanel";
import { requireRolePage } from "@/lib/rbac";
import { prisma } from "@/lib/prisma";

export default async function ReviewPage({ params }: { params: Promise<{ bookId: string }> }) {
  await requireRolePage(["ADMIN", "MODERATOR"], "/");
  const id = Number((await params).bookId);
  const book = Number.isSafeInteger(id) && id > 0
    ? await prisma.book.findUnique({ where: { id }, select: { id: true, title: true, subjectId: true } })
    : null;
  if (!book) notFound();

  return (
    <main className="min-h-screen bg-gray-50 px-4 py-8 text-gray-900">
      <div className="mx-auto max-w-3xl space-y-4">
        <Link href="/dashboard" className="text-sm text-blue-600">← Dashboard</Link>
        <h1 className="text-2xl font-bold">{book.title}</h1>
        <ReviewPanel bookId={book.id} subjectId={book.subjectId} />
      </div>
    </main>
  );
}

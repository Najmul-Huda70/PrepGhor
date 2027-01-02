import Link from "next/link";
import AdminDashboard from "@/components/dashboard/AdminDashboard";
import { requireAuthPage } from "@/lib/rbac";
import { prisma } from "@/lib/prisma";

export default async function DashboardPage() {
  const session = await requireAuthPage();
  const role = session.user.role ?? "USER";
  const staff = role === "ADMIN" || role === "MODERATOR";

  if (staff) {
    return <AdminDashboard isAdmin={role === "ADMIN"} />;
  }

  const books = await prisma.book.findMany({
    where: { pages: { some: { mcqs: { some: { published: true } } } } },
    select: { id: true, title: true, subject: { select: { name: true } } },
    orderBy: { title: "asc" },
  });

  return (
    <main className="min-h-screen bg-[#F5F8FC] px-4 py-8 text-[#012B72] sm:px-6">
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Published Books</h1>
            <p className="mt-1 text-sm text-[#64748B]">Choose a book to start practicing MCQs.</p>
          </div>
          <Link href="/" className="text-sm font-medium text-[#0262D9] hover:underline">
            Home
          </Link>
        </div>

        {books.length ? (
          <div className="grid gap-4 sm:grid-cols-2">
            {books.map((book) => (
              <Link
                key={book.id}
                href={`/practice/${book.id}`}
                className="block rounded-2xl border border-[#E3EAF4] bg-white p-5 transition hover:border-[#BFD2F2] hover:shadow-md"
              >
                <p className="text-xs font-medium text-[#64748B]">{book.subject.name}</p>
                <h2 className="mt-1 text-base font-bold text-[#012B72]">{book.title}</h2>
              </Link>
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-[#E3EAF4] bg-white p-10 text-center text-sm text-[#64748B]">
            এখনো কোনো MCQ publish হয়নি।
          </div>
        )}
      </div>
    </main>
  );
}

import Link from "next/link";
import AdminDashboard from "@/components/dashboard/AdminDashboard";
import { requireAuthPage } from "@/lib/rbac";
import { prisma } from "@/lib/prisma";

export default async function DashboardPage() {
  const session = await requireAuthPage();
  const role = session.user.role ?? "USER";
  const staff = role === "ADMIN" || role === "MODERATOR";

  const books = staff
    ? []
    : await prisma.book.findMany({
        where: { pages: { some: { mcqs: { some: { published: true } } } } },
        select: { id: true, title: true },
        orderBy: { title: "asc" },
      });

  return (
    <main className="min-h-screen bg-gray-50 px-4 py-8 text-gray-900 sm:px-6">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold">{staff ? "Admin Dashboard" : "Books"}</h1>
          {staff && <Link href="/dashboard/books" className="text-sm text-blue-600">Manage books & uploads</Link>}
        </div>
        {staff ? (
          <AdminDashboard isAdmin={role === "ADMIN"} />
        ) : books.length ? (
          books.map((book) => (
            <Link key={book.id} href={`/practice/${book.id}`}
              className="block rounded-xl border border-gray-200 bg-white p-4 font-medium">
              {book.title}
            </Link>
          ))
        ) : (
          <p className="text-sm text-gray-500">এখনো কোনো MCQ publish হয়নি।</p>
        )}
      </div>
    </main>
  );
}

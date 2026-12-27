import BookManager from "@/components/dashboard/BookManager";
import { requireRolePage } from "@/lib/rbac";

export default async function AdminBooksPage() {
  await requireRolePage(["ADMIN", "MODERATOR"], "/");

  return (
    <main className="min-h-screen bg-gray-50 px-4 py-8 sm:px-6">
      <h1 className="text-2xl font-bold text-gray-900">Book Management</h1>
      <BookManager />
    </main>
  );
}
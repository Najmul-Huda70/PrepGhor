import BookManager from "@/components/dashboard/BookManager";
import { requireRolePage } from "@/lib/rbac";

export default async function AdminBooksPage() {
  await requireRolePage(["ADMIN", "MODERATOR"], "/dashboard");

  return <BookManager />;
}

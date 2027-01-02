import ExamTagsManager from "@/components/dashboard/ExamTagsManager";
import { requireRolePage } from "@/lib/rbac";

export default async function ExamTagsPage() {
  const session = await requireRolePage(["ADMIN", "MODERATOR"], "/dashboard");
  return <ExamTagsManager isAdmin={session.user.role === "ADMIN"} />;
}

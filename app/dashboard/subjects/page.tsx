import SubjectsManager from "@/components/dashboard/SubjectsManager";
import { requireRolePage } from "@/lib/rbac";

export default async function SubjectsPage() {
  const session = await requireRolePage(["ADMIN", "MODERATOR"], "/dashboard");
  return <SubjectsManager isAdmin={session.user.role === "ADMIN"} />;
}

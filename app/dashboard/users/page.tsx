import UsersManager from "@/components/dashboard/UsersManager";
import { requireRolePage } from "@/lib/rbac";

export default async function UsersPage() {
  const session = await requireRolePage(["ADMIN"], "/dashboard");
  return <UsersManager currentUserId={session.user.id} />;
}

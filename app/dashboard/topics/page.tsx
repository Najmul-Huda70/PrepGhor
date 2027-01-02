import TopicsManager from "@/components/dashboard/TopicsManager";
import { requireRolePage } from "@/lib/rbac";
import { parseIntId } from "@/lib/api-response";

export default async function TopicsPage({
  searchParams,
}: {
  searchParams: Promise<{ subjectId?: string }>;
}) {
  const session = await requireRolePage(["ADMIN", "MODERATOR"], "/dashboard");
  const sp = await searchParams;
  return (
    <TopicsManager
      isAdmin={session.user.role === "ADMIN"}
      initialSubjectId={sp.subjectId ? parseIntId(sp.subjectId) ?? undefined : undefined}
    />
  );
}

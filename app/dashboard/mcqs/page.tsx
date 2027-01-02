import McqsManager from "@/components/dashboard/McqsManager";
import { requireRolePage } from "@/lib/rbac";
import { parseIntId } from "@/lib/api-response";

export default async function McqsPage({
  searchParams,
}: {
  searchParams: Promise<{
    bookId?: string;
    topicId?: string;
    reviewStatus?: string;
    aiCheckStatus?: string;
    published?: string;
  }>;
}) {
  const session = await requireRolePage(["ADMIN", "MODERATOR"], "/dashboard");
  const sp = await searchParams;

  return (
    <McqsManager
      isAdmin={session.user.role === "ADMIN"}
      initialBookId={sp.bookId ? parseIntId(sp.bookId) ?? undefined : undefined}
      initialTopicId={sp.topicId ? parseIntId(sp.topicId) ?? undefined : undefined}
      initialReviewStatus={sp.reviewStatus ?? ""}
      initialAiCheckStatus={sp.aiCheckStatus ?? ""}
      initialPublished={sp.published ?? ""}
    />
  );
}

import { requireRoleApi } from "@/lib/rbac";
import { fail, handlePrismaError, ok, parseIntId } from "@/lib/api-response";
import { reviewMcq } from "@/lib/services/review.service";

type Params = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Params) {
  const { session, response } = await requireRoleApi(["ADMIN", "MODERATOR"]);
  if (response || !session) return response;

  const id = parseIntId((await params).id);
  if (!id) return fail("Invalid mcq id");

  try {
    const { action } = await request.json();
    if (!["approve", "reject", "recheck"].includes(action)) return fail("Unknown action");
    await reviewMcq(id, action, session.user.id);
    return ok({ id });
  } catch (err) {
    if (err instanceof Error && err.message === "NO_CORRECT_ANSWER") {
      return fail("Select exactly one correct answer before approving.", 409);
    }
    if (err instanceof Error && err.message === "MCQ_NOT_FOUND") {
      return fail("MCQ not found", 404);
    }
    return handlePrismaError(err);
  }
}

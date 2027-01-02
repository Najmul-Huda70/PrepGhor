import { requireRoleApi } from "@/lib/rbac";
import { fail, handlePrismaError, ok, parseIntId } from "@/lib/api-response";
import { getBookOverview } from "@/lib/services/pipeline.service";

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Params) {
  const { response } = await requireRoleApi(["ADMIN", "MODERATOR"]);
  if (response) return response;

  const id = parseIntId((await params).id);
  if (!id) return fail("Invalid book id", 400);

  try {
    const overview = await getBookOverview(id);
    if (!overview) return fail("Book not found", 404);
    return ok(overview);
  } catch (err) {
    return handlePrismaError(err);
  }
}

import { requireRoleApi } from "@/lib/rbac";
import { fail, handlePrismaError, ok, parseIntId } from "@/lib/api-response";
import { deleteExamTag } from "@/lib/services/exam-tag.service";

type Params = { params: Promise<{ id: string }> };

export async function DELETE(_request: Request, { params }: Params) {
  const { response } = await requireRoleApi(["ADMIN"]);
  if (response) return response;

  const { id: rawId } = await params;
  const id = parseIntId(rawId);
  if (!id) return fail("Invalid exam tag id", 400);

  try {
    await deleteExamTag(id);
    return ok({ deleted: true, id });
  } catch (err) {
    return handlePrismaError(err);
  }
}

import { requireRoleApi } from "@/lib/rbac";
import { updateExamTagSchema } from "@/lib/validations/content";
import { fail, handlePrismaError, ok, parseIntId } from "@/lib/api-response";
import {
  deleteExamTag,
  getExamTagById,
  updateExamTag,
} from "@/lib/services/exam-tag.service";

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Params) {
  const { id: rawId } = await params;
  const id = parseIntId(rawId);
  if (!id) return fail("Invalid exam tag id", 400);

  try {
    const tag = await getExamTagById(id);
    if (!tag) return fail("Exam tag not found", 404);
    return ok(tag);
  } catch (err) {
    return handlePrismaError(err);
  }
}

export async function PATCH(request: Request, { params }: Params) {
  const { response } = await requireRoleApi(["ADMIN", "MODERATOR"]);
  if (response) return response;

  const { id: rawId } = await params;
  const id = parseIntId(rawId);
  if (!id) return fail("Invalid exam tag id", 400);

  try {
    const body = await request.json();
    const parsed = updateExamTagSchema.safeParse(body);
    if (!parsed.success) {
      return fail("Validation failed", 400, parsed.error.flatten().fieldErrors);
    }

    const tag = await updateExamTag(id, parsed.data);
    return ok(tag);
  } catch (err) {
    return handlePrismaError(err);
  }
}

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

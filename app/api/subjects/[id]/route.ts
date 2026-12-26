import { requireRoleApi } from "@/lib/rbac";
import { updateSubjectSchema } from "@/lib/validations/curriculum";
import { fail, handlePrismaError, ok, parseIntId } from "@/lib/api-response";
import {
  deleteSubject,
  getSubjectById,
  updateSubject,
} from "@/lib/services/subject.service";

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Params) {
  const { id: rawId } = await params;
  const id = parseIntId(rawId);
  if (!id) return fail("Invalid subject id", 400);

  try {
    const subject = await getSubjectById(id);
    if (!subject) return fail("Subject not found", 404);
    return ok(subject);
  } catch (err) {
    return handlePrismaError(err);
  }
}

export async function PATCH(request: Request, { params }: Params) {
  const { response } = await requireRoleApi(["ADMIN", "MODERATOR"]);
  if (response) return response;

  const { id: rawId } = await params;
  const id = parseIntId(rawId);
  if (!id) return fail("Invalid subject id", 400);

  try {
    const body = await request.json();
    const parsed = updateSubjectSchema.safeParse(body);

    if (!parsed.success) {
      return fail("Validation failed", 400, parsed.error.flatten().fieldErrors);
    }

    const subject = await updateSubject(id, parsed.data.name);
    return ok(subject);
  } catch (err) {
    return handlePrismaError(err);
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  const { response } = await requireRoleApi(["ADMIN"]);
  if (response) return response;

  const { id: rawId } = await params;
  const id = parseIntId(rawId);
  if (!id) return fail("Invalid subject id", 400);

  try {
    await deleteSubject(id);
    return ok({ deleted: true, id });
  } catch (err) {
    return handlePrismaError(err);
  }
}

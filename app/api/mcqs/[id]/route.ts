import { isStaff, requireRoleApi } from "@/lib/rbac";
import { toPublicMcq } from "@/lib/public-data";
import { updateMcqSchema } from "@/lib/validations/content";
import { fail, handlePrismaError, ok, parseIntId } from "@/lib/api-response";
import { deleteMcq, getMcqById, updateMcq } from "@/lib/services/mcq.service";

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Params) {
  const { id: rawId } = await params;
  const id = parseIntId(rawId);
  if (!id) return fail("Invalid mcq id", 400);

  try {
    const mcq = await getMcqById(id);
    const staff = await isStaff();
    if (!mcq || (!staff && !mcq.published)) return fail("MCQ not found", 404);
    return ok(staff ? mcq : toPublicMcq(mcq));
  } catch (err) {
    return handlePrismaError(err);
  }
}

export async function PATCH(request: Request, { params }: Params) {
  const { session, response } = await requireRoleApi(["ADMIN", "MODERATOR"]);
  if (response || !session) return response;

  const { id: rawId } = await params;
  const id = parseIntId(rawId);
  if (!id) return fail("Invalid mcq id", 400);

  try {
    const body = await request.json();
    const parsed = updateMcqSchema.safeParse(body);
    if (!parsed.success) {
      return fail("Validation failed", 400, parsed.error.flatten().fieldErrors);
    }

    const mcq = await updateMcq(id, {
      ...parsed.data,
      reviewedById: session.user.id,
    });
    return ok(mcq);
  } catch (err) {
    return handlePrismaError(err);
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  const { response } = await requireRoleApi(["ADMIN"]);
  if (response) return response;

  const { id: rawId } = await params;
  const id = parseIntId(rawId);
  if (!id) return fail("Invalid mcq id", 400);

  try {
    await deleteMcq(id);
    return ok({ deleted: true, id });
  } catch (err) {
    return handlePrismaError(err);
  }
}

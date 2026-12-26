import { requireAuthApi, requireRoleApi } from "@/lib/rbac";
import { updateUserSchema } from "@/lib/validations/user";
import { fail, handlePrismaError, ok } from "@/lib/api-response";
import { deleteUser, getUserById, updateUser } from "@/lib/services/user.service";

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Params) {
  const { session, response } = await requireAuthApi();
  if (response || !session) return response;

  const { id } = await params;
  if (!id.trim()) return fail("Invalid user id", 400);

  const isAdmin = session.user.role === "ADMIN";
  if (!isAdmin && session.user.id !== id) {
    return fail("Forbidden", 403);
  }

  try {
    const user = await getUserById(id);
    if (!user) return fail("User not found", 404);
    return ok(user);
  } catch (err) {
    return handlePrismaError(err);
  }
}

export async function PATCH(request: Request, { params }: Params) {
  const { session, response } = await requireRoleApi(["ADMIN"]);
  if (response || !session) return response;

  const { id } = await params;
  if (!id.trim()) return fail("Invalid user id", 400);

  try {
    const body = await request.json();
    const parsed = updateUserSchema.safeParse(body);
    if (!parsed.success) {
      return fail("Validation failed", 400, parsed.error.flatten().fieldErrors);
    }

    const user = await updateUser(id, session.user.id, parsed.data);
    return ok(user);
  } catch (err) {
    if (err instanceof Error && err.message === "SELF_ROLE_DOWNGRADE") {
      return fail("You cannot remove your own ADMIN role.", 400);
    }
    return handlePrismaError(err);
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  const { session, response } = await requireRoleApi(["ADMIN"]);
  if (response || !session) return response;

  const { id } = await params;
  if (!id.trim()) return fail("Invalid user id", 400);

  try {
    await deleteUser(id, session.user.id);
    return ok({ deleted: true, id });
  } catch (err) {
    if (err instanceof Error && err.message === "SELF_DELETE") {
      return fail("You cannot delete your own account.", 400);
    }
    return handlePrismaError(err);
  }
}

import { requireRoleApi } from "@/lib/rbac";
import { createUserSchema, userRoleEnum } from "@/lib/validations/user";
import { fail, handlePrismaError, ok } from "@/lib/api-response";
import { createUser, getUsers } from "@/lib/services/user.service";
import type { UserRole } from "@/app/generated/prisma/client";

export async function GET(request: Request) {
  const { response } = await requireRoleApi(["ADMIN"]);
  if (response) return response;

  const { searchParams } = new URL(request.url);
  const roleParam = searchParams.get("role");
  const q = searchParams.get("q") ?? undefined;

  let role: UserRole | undefined;
  if (roleParam !== null) {
    const parsedRole = userRoleEnum.safeParse(roleParam);
    if (!parsedRole.success) {
      return fail("Invalid role query parameter", 400);
    }
    role = parsedRole.data;
  }

  try {
    const users = await getUsers({ role, q });
    return ok(users);
  } catch (err) {
    return handlePrismaError(err);
  }
}

export async function POST(request: Request) {
  const { response } = await requireRoleApi(["ADMIN"]);
  if (response) return response;

  try {
    const body = await request.json();
    const parsed = createUserSchema.safeParse(body);
    if (!parsed.success) {
      return fail("Validation failed", 400, parsed.error.flatten().fieldErrors);
    }

    const user = await createUser(parsed.data);
    return ok(user, 201);
  } catch (err) {
    return handlePrismaError(err);
  }
}

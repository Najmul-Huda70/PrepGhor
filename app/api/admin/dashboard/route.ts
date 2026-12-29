import { requireRoleApi } from "@/lib/rbac";
import { handlePrismaError, ok } from "@/lib/api-response";
import { getDashboard } from "@/lib/services/pipeline.service";

export async function GET() {
  const { response } = await requireRoleApi(["ADMIN", "MODERATOR"]);
  if (response) return response;
  try {
    return ok(await getDashboard());
  } catch (err) {
    return handlePrismaError(err);
  }
}

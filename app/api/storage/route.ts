import { requireRoleApi } from "@/lib/rbac";
import { handlePrismaError, ok } from "@/lib/api-response";
import { countPdfSlots, MAX_STORED_PDFS } from "@/lib/services/storage.service";

export async function GET() {
  const { response } = await requireRoleApi(["ADMIN", "MODERATOR"]);
  if (response) return response;
  try {
    return ok({ used: await countPdfSlots(), limit: MAX_STORED_PDFS });
  } catch (err) {
    return handlePrismaError(err);
  }
}

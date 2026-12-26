import { requireRoleApi } from "@/lib/rbac";
import { createExamTagSchema } from "@/lib/validations/content";
import { fail, handlePrismaError, ok } from "@/lib/api-response";
import { createExamTag, getExamTags } from "@/lib/services/exam-tag.service";

export async function GET() {
  try {
    const tags = await getExamTags();
    return ok(tags);
  } catch (err) {
    return handlePrismaError(err);
  }
}

export async function POST(request: Request) {
  const { response } = await requireRoleApi(["ADMIN", "MODERATOR"]);
  if (response) return response;

  try {
    const body = await request.json();
    const parsed = createExamTagSchema.safeParse(body);
    if (!parsed.success) {
      return fail("Validation failed", 400, parsed.error.flatten().fieldErrors);
    }

    const tag = await createExamTag(parsed.data);
    return ok(tag, 201);
  } catch (err) {
    return handlePrismaError(err);
  }
}

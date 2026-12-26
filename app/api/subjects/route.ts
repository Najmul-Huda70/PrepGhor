import { requireRoleApi } from "@/lib/rbac";
import { createSubjectSchema } from "@/lib/validations/curriculum";
import { fail, handlePrismaError, ok } from "@/lib/api-response";
import { createSubject, getSubjects } from "@/lib/services/subject.service";

export async function GET() {
  try {
    const subjects = await getSubjects();
    return ok(subjects);
  } catch (err) {
    return handlePrismaError(err);
  }
}

export async function POST(request: Request) {
  const { response } = await requireRoleApi(["ADMIN", "MODERATOR"]);
  if (response) return response;

  try {
    const body = await request.json();
    const parsed = createSubjectSchema.safeParse(body);

    if (!parsed.success) {
      return fail("Validation failed", 400, parsed.error.flatten().fieldErrors);
    }

    const subject = await createSubject(parsed.data.name);
    return ok(subject, 201);
  } catch (err) {
    return handlePrismaError(err);
  }
}

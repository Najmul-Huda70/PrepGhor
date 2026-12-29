import { isStaff, requireRoleApi } from "@/lib/rbac";
import { toPublicMcq } from "@/lib/public-data";
import { updatePageSchema } from "@/lib/validations/content";
import { fail, handlePrismaError, ok, parseIntId } from "@/lib/api-response";
import { deletePage, getPageById, updatePage } from "@/lib/services/page.service";

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Params) {
  const { id: rawId } = await params;
  const id = parseIntId(rawId);
  if (!id) return fail("Invalid page id", 400);

  try {
    const page = await getPageById(id);
    if (!page) return fail("Page not found", 404);
    if (await isStaff()) return ok(page);
    return ok({
      id: page.id,
      number: page.number,
      book: page.book,
      mcqs: page.mcqs.filter((m) => m.published).map(toPublicMcq),
    });
  } catch (err) {
    return handlePrismaError(err);
  }
}

export async function PATCH(request: Request, { params }: Params) {
  const { response } = await requireRoleApi(["ADMIN", "MODERATOR"]);
  if (response) return response;

  const { id: rawId } = await params;
  const id = parseIntId(rawId);
  if (!id) return fail("Invalid page id", 400);

  try {
    const body = await request.json();
    const parsed = updatePageSchema.safeParse(body);
    if (!parsed.success) {
      return fail("Validation failed", 400, parsed.error.flatten().fieldErrors);
    }

    const page = await updatePage(id, parsed.data);
    return ok(page);
  } catch (err) {
    return handlePrismaError(err);
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  const { response } = await requireRoleApi(["ADMIN"]);
  if (response) return response;

  const { id: rawId } = await params;
  const id = parseIntId(rawId);
  if (!id) return fail("Invalid page id", 400);

  try {
    await deletePage(id);
    return ok({ deleted: true, id });
  } catch (err) {
    return handlePrismaError(err);
  }
}

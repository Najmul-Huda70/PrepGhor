import { isStaff, requireRoleApi } from "@/lib/rbac";
import { createPageSchema, pageStatusEnum } from "@/lib/validations/content";
import { fail, handlePrismaError, ok, parseIntId } from "@/lib/api-response";
import { createPage, getPages } from "@/lib/services/page.service";
import type { PageStatus } from "@/app/generated/prisma/client";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const bookIdParam = searchParams.get("bookId");
  const statusParam = searchParams.get("status");

  let bookId: number | undefined;
  if (bookIdParam !== null) {
    const parsedId = parseIntId(bookIdParam);
    if (!parsedId) return fail("Invalid bookId query parameter", 400);
    bookId = parsedId;
  }

  let status: PageStatus | undefined;
  if (statusParam !== null) {
    const parsedStatus = pageStatusEnum.safeParse(statusParam);
    if (!parsedStatus.success) return fail("Invalid status query parameter", 400);
    status = parsedStatus.data;
  }

  try {
    const pages = await getPages({ bookId, status });
    if (await isStaff()) return ok(pages);
    return ok(pages.map((p) => ({ id: p.id, bookId: p.bookId, number: p.number, book: p.book })));
  } catch (err) {
    return handlePrismaError(err);
  }
}

export async function POST(request: Request) {
  const { session, response } = await requireRoleApi(["ADMIN", "MODERATOR"]);
  if (response || !session) return response;

  try {
    const body = await request.json();
    const parsed = createPageSchema.safeParse(body);
    if (!parsed.success) {
      return fail("Validation failed", 400, parsed.error.flatten().fieldErrors);
    }

    const page = await createPage({
      ...parsed.data,
      createdById: session.user.id,
    });
    return ok(page, 201);
  } catch (err) {
    return handlePrismaError(err);
  }
}

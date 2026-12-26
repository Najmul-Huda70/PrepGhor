import { requireRoleApi } from "@/lib/rbac";
import { createMcqSchema } from "@/lib/validations/content";
import { fail, handlePrismaError, ok, parseIntId } from "@/lib/api-response";
import { createMcq, getMcqs } from "@/lib/services/mcq.service";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);

  const parseOptionalId = (key: string) => {
    const raw = searchParams.get(key);
    if (raw === null) return undefined;
    return parseIntId(raw) ?? NaN;
  };

  const topicId = parseOptionalId("topicId");
  const subjectId = parseOptionalId("subjectId");
  const pageId = parseOptionalId("pageId");
  const examTagId = parseOptionalId("examTagId");
  const page = parseOptionalId("page");
  const limit = parseOptionalId("limit");

  if (
    Number.isNaN(topicId) ||
    Number.isNaN(subjectId) ||
    Number.isNaN(pageId) ||
    Number.isNaN(examTagId) ||
    Number.isNaN(page) ||
    Number.isNaN(limit)
  ) {
    return fail("Invalid numeric query parameter", 400);
  }

  const publishedParam = searchParams.get("published");
  const needsReviewParam = searchParams.get("needsReview");

  try {
    const result = await getMcqs({
      topicId,
      subjectId,
      pageId,
      examTagId,
      page,
      limit,
      published:
        publishedParam === null ? undefined : publishedParam === "true",
      needsReview:
        needsReviewParam === null ? undefined : needsReviewParam === "true",
    });
    return ok(result);
  } catch (err) {
    return handlePrismaError(err);
  }
}

export async function POST(request: Request) {
  const { session, response } = await requireRoleApi(["ADMIN", "MODERATOR"]);
  if (response || !session) return response;

  try {
    const body = await request.json();
    const parsed = createMcqSchema.safeParse(body);
    if (!parsed.success) {
      return fail("Validation failed", 400, parsed.error.flatten().fieldErrors);
    }

    const mcq = await createMcq({
      ...parsed.data,
      reviewedById: session.user.id,
    });
    return ok(mcq, 201);
  } catch (err) {
    return handlePrismaError(err);
  }
}

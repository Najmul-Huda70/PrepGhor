
import { requireRoleApi } from "@/lib/rbac";
import { createBookSchema } from "@/lib/validations/content";
import { fail, handlePrismaError, ok, parseIntId } from "@/lib/api-response";
import { createBook, getBooks, toPublicBook } from "@/lib/services/book.service";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const subjectIdParam = searchParams.get("subjectId");

  let subjectId: number | undefined;

  if (subjectIdParam !== null) {
    const parsedId = parseIntId(subjectIdParam);
    if (!parsedId) {
      return fail("Invalid subjectId query parameter", 400);
    }
    subjectId = parsedId;
  }

  try {
    const books = await getBooks(subjectId);
    return ok(books);
  } catch (err) {
    return handlePrismaError(err);
  }
}

export async function POST(request: Request) {
  const { response } = await requireRoleApi(["ADMIN", "MODERATOR"]);
  if (response) return response;

  try {
    const body = await request.json();
    const parsed = createBookSchema.safeParse(body);

    if (!parsed.success) {
      return fail(
        "Validation failed",
        400,
        parsed.error.flatten().fieldErrors
      );
    }

    const book = await createBook(parsed.data);
    return ok(toPublicBook(book), 201);
  } catch (err) {
    return handlePrismaError(err);
  }
}

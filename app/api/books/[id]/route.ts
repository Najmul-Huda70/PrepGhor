import { requireRoleApi } from "@/lib/rbac";
import { updateBookSchema } from "@/lib/validations/content";
import { fail, handlePrismaError, ok, parseIntId } from "@/lib/api-response";
import { deleteBook, getBookById, toPublicBook, updateBook } from "@/lib/services/book.service";

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Params) {
  const { id: rawId } = await params;
  const id = parseIntId(rawId);
  if (!id) return fail("Invalid book id", 400);

  try {
    const book = await getBookById(id);
    if (!book) return fail("Book not found", 404);
    return ok(toPublicBook(book));
  } catch (err) {
    return handlePrismaError(err);
  }
}

export async function PATCH(request: Request, { params }: Params) {
  const { response } = await requireRoleApi(["ADMIN", "MODERATOR"]);
  if (response) return response;

  const { id: rawId } = await params;
  const id = parseIntId(rawId);
  if (!id) return fail("Invalid book id", 400);

  try {
    const body = await request.json();
    const parsed = updateBookSchema.safeParse(body);
    if (!parsed.success) {
      return fail("Validation failed", 400, parsed.error.flatten().fieldErrors);
    }

    const book = await updateBook(id, parsed.data);
    return ok(toPublicBook(book));
  } catch (err) {
    return handlePrismaError(err);
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  const { response } = await requireRoleApi(["ADMIN"]);
  if (response) return response;

  const { id: rawId } = await params;
  const id = parseIntId(rawId);
  if (!id) return fail("Invalid book id", 400);

  try {
    await deleteBook(id);
    return ok({ deleted: true, id });
  } catch (err) {
    if (err instanceof Error && err.message === "BOOK_BUSY") {
      return fail("Upload, processing or cleanup is still running for this book.", 409);
    }
    return handlePrismaError(err);
  }
}

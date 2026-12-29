
import { NextRequest } from "next/server";
import { requireRoleApi } from "@/lib/rbac";
import { getBookById } from "@/lib/services/book.service";
import { createPdfUploadSession } from "@/lib/services/pdf-upload.service";
import {
  createMultipartUpload,
  abortMultipartUpload,
} from "@/lib/storage/b2";
import { fail, ok, parseIntId } from "@/lib/api-response";

const MAX_PDF_SIZE = 500 * 1024 * 1024;

export async function POST(request: NextRequest) {
  try {
    // 1. Authorization
    const { session, response } = await requireRoleApi([
      "ADMIN",
      "MODERATOR",
    ]);

    if (response || !session) return response;

    // 2. Parse request body
    const body = await request.json();

    const bookId = parseIntId(String(body.bookId ?? ""));
    const { fileName, fileSize } = body;

    // 3. Validate input
    if (!bookId) {
      return fail("Invalid book ID.");
    }

    if (
      typeof fileName !== "string" ||
      fileName.trim().length === 0 ||
      fileName.length > 255 ||
      !fileName.toLowerCase().endsWith(".pdf")
    ) {
      return fail("Invalid PDF filename.");
    }

    if (
      typeof fileSize !== "number" ||
      !Number.isSafeInteger(fileSize) ||
      fileSize <= 0 ||
      fileSize > MAX_PDF_SIZE
    ) {
      return fail("PDF size must be between 1 byte and 500 MB.");
    }

    // 4. Check book
    const book = await getBookById(bookId);

    if (!book) {
      return fail("Book not found.", 404);
    }

    // 5. Generate unique storage key
    const key = `books/${bookId}/original/${crypto.randomUUID()}.pdf`;

    // 6. Start B2 multipart upload
    const upload = await createMultipartUpload({
      key,
      contentType: "application/pdf",
    });

    try {
      // 7. Save upload session in database
      const uploadSession = await createPdfUploadSession({
        bookId,
        userId: session.user.id,
        key,
        uploadId: upload.uploadId,
        fileName: fileName.trim(),
        fileSize,
      });

      return ok(
        {
          sessionId: uploadSession.id,
          bookId,
          key,
          uploadId: upload.uploadId,
          fileName: uploadSession.fileName,
          fileSize,
          expiresAt: uploadSession.expiresAt,
        },
        201
      );
    } catch (error) {
      // Database failed: clean up B2 multipart upload
      try {
        await abortMultipartUpload({
          key,
          uploadId: upload.uploadId,
        });
      } catch (abortError) {
        console.error("[B2_ABORT_ERROR]", abortError);
      }

      throw error;
    }
  } catch (error) {
    console.error("[PDF_UPLOAD_INIT_ERROR]", error);

    if (error instanceof Error) {
      if (error.message === "BOOK_HAS_MCQS_PDF_REPLACE_BLOCKED") {
        return fail(
          "This Book already has MCQs. PDF replacement is blocked; create a new Book for another edition.",
          409
        );
      }

      if (error.message === "PDF_PROCESSING_IN_PROGRESS") {
        return fail("This Book is already being processed. Try again later.", 409);
      }

      if (error.message === "PDF_UPLOAD_ALREADY_IN_PROGRESS") {
        return fail("A PDF upload is already in progress for this Book.", 409);
      }

      if (error.message === "PDF_STORAGE_FULL") {
        return fail(
          "PDF storage is full (5/5). Clean up or delete a PDF first.",
          409
        );
      }

      if (error.message === "BOOK_NOT_FOUND") {
        return fail("Book not found.", 404);
      }
    }

    return fail("Failed to initialize PDF upload.", 500);
  }
}

import { NextRequest } from "next/server";
import { requireRoleApi } from "@/lib/rbac";
import {
  getPdfUploadSessionForCompletion,
  finalizePdfUploadSession,
  markPdfUploadSessionAborted,
} from "@/lib/services/pdf-upload.service";
import {
  completeMultipartUpload as completeB2MultipartUpload,
  fileExists,
  getFileMetadata,
  deleteFile,
} from "@/lib/storage/b2";
import { fail, ok } from "@/lib/api-response";

const PART_SIZE = 10 * 1024 * 1024;

export async function POST(request: NextRequest) {
  try {
    // 1. Authorization
    const { session, response } = await requireRoleApi([
      "ADMIN",
      "MODERATOR",
    ]);

    if (response || !session) return response;

    // 2. Parse request
    const body = await request.json();
    const { sessionId, key, uploadId, parts } = body;

    if (
      typeof sessionId !== "string" ||
      typeof key !== "string" ||
      typeof uploadId !== "string"
    ) {
      return fail("Invalid upload information.");
    }

    // 3. Verify upload session ownership
    const uploadSession = await getPdfUploadSessionForCompletion({
      sessionId,
      key,
      uploadId,
      userId: session.user.id,
    });

    if (!uploadSession) {
      return fail("Upload session not found.", 404);
    }

    // 4. Handle an already completed upload (idempotent retry)
    if (uploadSession.status === "COMPLETED") {
      if (uploadSession.book.pdfKey !== key) {
        return fail(
          "Completed upload no longer belongs to this book.",
          409
        );
      }

      const metadata = await getFileMetadata(key);

      if (
        metadata.contentLength !== Number(uploadSession.fileSize) ||
        metadata.contentType !== "application/pdf"
      ) {
        return fail("Completed PDF verification failed.", 422);
      }

      return ok({
        message: "PDF uploaded successfully.",
        bookId: uploadSession.bookId,
        key,
        fileSize: Number(uploadSession.fileSize),
      });
    }

    if (
      uploadSession.status !== "INITIATED" ||
      uploadSession.expiresAt <= new Date()
    ) {
      return fail("Upload session is no longer active.", 409);
    }

    // 5. Validate expected multipart parts
    const expectedParts = Math.ceil(
      Number(uploadSession.fileSize) / PART_SIZE
    );

    if (
      !Array.isArray(parts) ||
      parts.length !== expectedParts ||
      expectedParts < 1
    ) {
      return fail("Invalid uploaded parts.");
    }

    const validParts: {
      PartNumber: number;
      ETag: string;
    }[] = [];

    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];

      if (
        !part ||
        part.PartNumber !== i + 1 ||
        typeof part.ETag !== "string" ||
        part.ETag.trim().length === 0
      ) {
        return fail("Invalid part information.");
      }

      validParts.push({
        PartNumber: part.PartNumber,
        ETag: part.ETag,
      });
    }

    // 6. Complete B2 multipart upload
    const alreadyUploaded = await fileExists(key);

    if (!alreadyUploaded) {
      await completeB2MultipartUpload({
        key,
        uploadId,
        parts: validParts,
      });
    }

    // 7. Verify the actual B2 object before changing database records
    const metadata = await getFileMetadata(key);

    if (
      metadata.contentLength !== Number(uploadSession.fileSize) ||
      metadata.contentType !== "application/pdf"
    ) {
      return fail("Uploaded PDF verification failed.", 422);
    }

    // 8. Atomically replace old pages and create a processing job
    let result: Awaited<ReturnType<typeof finalizePdfUploadSession>>;

    try {
      result = await finalizePdfUploadSession({
        sessionId,
        userId: session.user.id,
        pdfSize: uploadSession.fileSize,
      });
    } catch (finalizeError) {
      if (
        finalizeError instanceof Error &&
        finalizeError.message === "BOOK_HAS_MCQS_PDF_REPLACE_BLOCKED"
      ) {
        // The multipart object is already complete in B2. Remove this
        // rejected replacement and close its upload session.
        try {
          await deleteFile(key);
          await markPdfUploadSessionAborted(sessionId);
        } catch (cleanupError) {
          console.error("[REJECTED_PDF_CLEANUP_ERROR]", cleanupError);
          return fail(
            "PDF replacement is blocked, but cleanup did not finish. Retry the upload completion.",
            503
          );
        }

        return fail(
          "This Book already has MCQs. PDF replacement is blocked; create a new Book for another edition.",
          409
        );
      }

      if (
        finalizeError instanceof Error &&
        finalizeError.message === "PDF_PROCESSING_IN_PROGRESS"
      ) {
        try {
          await deleteFile(key);
          await markPdfUploadSessionAborted(sessionId);
        } catch (cleanupError) {
          console.error("[REJECTED_PDF_CLEANUP_ERROR]", cleanupError);
          return fail(
            "PDF upload was rejected, but cleanup did not finish. Retry the upload completion.",
            503
          );
        }

        return fail("This Book is already being processed. Try again later.", 409);
      }

      throw finalizeError;
    }

    return ok({
      message: "PDF uploaded successfully. Processing queued.",
      bookId: result.bookId,
      key: result.newPdfKey,
      fileSize: Number(uploadSession.fileSize),
      processingJobId: result.processingJobId,
    });
  } catch (error) {
    console.error("[PDF_UPLOAD_COMPLETE_ERROR]", error);

    if (
      error instanceof Error &&
      error.message === "UPLOAD_SESSION_NOT_ACTIVE"
    ) {
      return fail("Upload session is no longer active.", 409);
    }

    if (
      error instanceof Error &&
      error.message === "BOOK_NOT_FOUND"
    ) {
      return fail("Book not found.", 404);
    }

    if (
      error instanceof Error &&
      error.message === "PDF_PROCESSING_IN_PROGRESS"
    ) {
      return fail("This Book is already being processed. Try again later.", 409);
    }

    return fail("Failed to complete PDF upload.", 500);
  }
}

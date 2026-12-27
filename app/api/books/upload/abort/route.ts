
import { NextRequest } from "next/server";
import { requireRoleApi } from "@/lib/rbac";
import {
  getActivePdfUploadSession,
  markPdfUploadSessionAborted,
} from "@/lib/services/pdf-upload.service";
import { abortMultipartUpload } from "@/lib/storage/b2";
import { fail, ok } from "@/lib/api-response";

export async function POST(request: NextRequest) {
  try {
    // 1. Authorization
    const { session, response } = await requireRoleApi([
      "ADMIN",
      "MODERATOR",
    ]);

    if (response || !session) return response;

    // 2. Parse body
    const body = await request.json();
    const { key, uploadId } = body;

    if (
      typeof key !== "string" ||
      typeof uploadId !== "string"
    ) {
      return fail("Invalid upload information.");
    }

    // 3. Verify ownership
    const uploadSession = await getActivePdfUploadSession({
      key,
      uploadId,
      userId: session.user.id,
    });

    if (!uploadSession) {
      return fail("Upload session not found or expired.", 404);
    }

    // 4. Abort B2 multipart upload
    await abortMultipartUpload({
      key,
      uploadId,
    });

    // 5. Update database status
    const result = await markPdfUploadSessionAborted(
      uploadSession.id
    );

    if (result.count !== 1) {
      return fail("Upload session could not be aborted.", 409);
    }

    return ok({
      message: "PDF upload aborted successfully.",
      sessionId: uploadSession.id,
    });
  } catch (error) {
    console.error("[PDF_UPLOAD_ABORT_ERROR]", error);
    return fail("Failed to abort PDF upload.", 500);
  }
}

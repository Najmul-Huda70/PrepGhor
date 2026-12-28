
import { NextRequest } from "next/server";
import { requireRoleApi } from "@/lib/rbac";
import { getActivePdfUploadSession } from "@/lib/services/pdf-upload.service";
import { createPresignedPartUrl } from "@/lib/storage/b2";
import { fail, ok } from "@/lib/api-response";

const MAX_PART_NUMBER = 10000;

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

    const { key, uploadId, partNumber } = body;

    // 3. Validate storage key
    if (
      typeof key !== "string" ||
      !/^books\/\d+\/original\/[a-f0-9-]+\.pdf$/i.test(key)
    ) {
      return fail("Invalid storage key.");
    }

    // 4. Validate upload ID
    if (
      typeof uploadId !== "string" ||
      uploadId.length < 1 ||
      uploadId.length > 2048
    ) {
      return fail("Invalid upload ID.");
    }

    // 5. Validate part number
    if (
      typeof partNumber !== "number" ||
      !Number.isInteger(partNumber) ||
      partNumber < 1 ||
      partNumber > MAX_PART_NUMBER
    ) {
      return fail("Invalid part number.");
    }

    // 6. Verify upload ownership and status
    const uploadSession = await getActivePdfUploadSession({
      uploadId,
      key,
      userId: session.user.id,
    });

    if (!uploadSession) {
      return fail("Upload session not found or expired.", 404);
    }

    // 7. Generate presigned URL
    const url = await createPresignedPartUrl({
      key,
      uploadId,
      partNumber,
    });

    return ok({
      url,
      partNumber,
      expiresIn: 3600,
    });
  } catch (error) {
    console.error("[PDF_PART_URL_ERROR]", error);
    return fail("Failed to generate upload URL.", 500);
  }
}


import { validatePdfFile } from "@/lib/validations/pdf";

const PART_SIZE = 10 * 1024 * 1024;
const CONCURRENCY = 3;
const MAX_RETRIES = 3;

type UploadSession = {
  sessionId: string;
  bookId: number;
  key: string;
  uploadId: string;
};

type UploadedPart = {
  PartNumber: number;
  ETag: string;
};

type ApiResponse<T> = {
  success: boolean;
  data?: T;
  error?: string;
};

class ApiRequestError extends Error {
  constructor(
    message: string,
    public readonly status: number
  ) {
    super(message);
    this.name = "ApiRequestError";
  }
}

type UploadOptions = {
  bookId: number;
  file: File;
  onProgress?: (progress: number) => void;
};

async function apiRequest<T>(
  url: string,
  body: unknown
): Promise<T> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  const result = (await response.json()) as ApiResponse<T>;

  if (!response.ok || !result.success || !result.data) {
    throw new ApiRequestError(
      result.error || `Request failed: ${response.status}`,
      response.status
    );
  }

  return result.data;
}

async function uploadPart(
  session: UploadSession,
  file: File,
  partNumber: number
): Promise<UploadedPart> {
  const start = (partNumber - 1) * PART_SIZE;
  const end = Math.min(start + PART_SIZE, file.size);
  const chunk = file.slice(start, end);

  let lastError: unknown;

  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      const result = await apiRequest<{
        url: string;
        partNumber: number;
      }>("/api/books/upload/part-url", {
        key: session.key,
        uploadId: session.uploadId,
        partNumber,
      });

      const response = await fetch(result.url, {
        method: "PUT",
        body: chunk,
      });

      if (!response.ok) {
        throw new Error(
          `Part ${partNumber} upload failed: HTTP ${response.status}`
        );
      }

      const etag = response.headers.get("ETag");

      if (!etag) {
        throw new Error(
          `ETag missing for part ${partNumber}. Check B2 CORS configuration.`
        );
      }

      return {
        PartNumber: partNumber,
        ETag: etag,
      };
    } catch (error) {
      lastError = error;

      if (attempt < MAX_RETRIES) {
        await new Promise((resolve) =>
          setTimeout(resolve, attempt * 1000)
        );
      }
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error(`Part ${partNumber} upload failed.`);
}

async function abortSession(session: UploadSession) {
  try {
    await apiRequest("/api/books/upload/abort", {
      key: session.key,
      uploadId: session.uploadId,
    });
  } catch (error) {
    console.error("Upload abort failed:", error);
  }
}

export async function uploadBookPdf({
  bookId,
  file,
  onProgress,
}: UploadOptions) {
  const validation = await validatePdfFile(file);

  if (!validation.success) {
    throw new Error(validation.error);
  }

  if (file.size > 500 * 1024 * 1024) {
    throw new Error("PDF cannot exceed 500 MB.");
  }

  const session = await apiRequest<UploadSession>(
    "/api/books/upload",
    {
      bookId,
      fileName: file.name,
      fileSize: file.size,
    }
  );

  const totalParts = Math.ceil(file.size / PART_SIZE);
  const parts: UploadedPart[] = new Array(totalParts);

let nextPart = 1;
let uploadedBytes = 0;
let completeAttempted = false;
let workerFailed = false;
let firstWorkerError: unknown;

 const worker = async () => {
  while (!workerFailed) {
    const partNumber = nextPart++;

    if (partNumber > totalParts) return;

    try {
      const part = await uploadPart(
        session,
        file,
        partNumber
      );

      parts[partNumber - 1] = part;

      const start = (partNumber - 1) * PART_SIZE;
      uploadedBytes += Math.min(
        PART_SIZE,
        file.size - start
      );

      onProgress?.(
        Math.min(
          99,
          Math.round((uploadedBytes / file.size) * 100)
        )
      );
    } catch (error) {
      workerFailed = true;
      firstWorkerError ??= error;
      throw error;
    }
  }
};

  try {
   const workerResults = await Promise.allSettled(
  Array.from(
    { length: Math.min(CONCURRENCY, totalParts) },
    () => worker()
  )
);

const failedWorker = workerResults.find(
  (result) => result.status === "rejected"
);

if (failedWorker) {
  throw firstWorkerError instanceof Error
    ? firstWorkerError
    : new Error("One or more PDF parts failed to upload.");
}

    completeAttempted = true;

    let lastError: unknown;

    // Completion is idempotent on the server when the object
    // already exists, so retry once if the response is lost.
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        const result = await apiRequest(
          "/api/books/upload/complete",
          {
            sessionId: session.sessionId,
            key: session.key,
            uploadId: session.uploadId,
            parts,
          }
        );

        onProgress?.(100);
        return result;
      } catch (error) {
        // Client errors (especially 409 PDF replacement blocks) are
        // definitive and must not be retried as if the response was lost.
        if (
          error instanceof ApiRequestError &&
          error.status >= 400 &&
          error.status < 500
        ) {
          throw error;
        }

        lastError = error;

        if (attempt === 1) {
          await new Promise((resolve) =>
            setTimeout(resolve, 1000)
          );
        }
      }
    }

    throw lastError instanceof Error
      ? lastError
      : new Error("Could not complete PDF upload.");
  } catch (error) {
    // Do not abort after completion was attempted:
    // the server may already have completed the upload.
    if (!completeAttempted) {
      await abortSession(session);
    }

    throw error;
  }
}

export type ApiEnvelope<T> = {
  success?: boolean;
  data?: T;
  error?: string;
  details?: Record<string, string[] | undefined>;
};

export class DashboardApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly details?: Record<string, string[] | undefined>
  ) {
    super(message);
    this.name = "DashboardApiError";
  }
}

export async function apiRequest<T>(
  url: string,
  options?: RequestInit
): Promise<T> {
  const response = await fetch(url, options);
  let result: ApiEnvelope<T> | null = null;

  try {
    result = (await response.json()) as ApiEnvelope<T>;
  } catch {
    result = null;
  }

  if (!response.ok || result?.success === false || result?.data === undefined) {
    const firstDetail = result?.details
      ? Object.values(result.details).flat().find(Boolean)
      : undefined;
    throw new DashboardApiError(
      firstDetail || result?.error || `Request failed (${response.status}).`,
      response.status,
      result?.details
    );
  }

  return result.data;
}

export function apiJson<T>(
  url: string,
  method: "POST" | "PATCH" | "DELETE",
  body?: unknown
): Promise<T> {
  return apiRequest<T>(url, {
    method,
    headers: body !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

export function formatBytes(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === "") return "No PDF";
  const bytes = Number(value);
  if (!Number.isFinite(bytes) || bytes <= 0) return "No PDF";
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export type BookTone = "blue" | "green" | "purple" | "orange" | "red";

export type BookSummaryLike = {
  hasPdf: boolean;
  processing: "QUEUED" | "PROCESSING" | "COMPLETED" | "FAILED" | null;
  pages: number;
  aiDone: number;
  aiActive: number;
  aiFailed: number;
  mcqs: number;
  reviewed: number;
  pendingReview: number;
  approvedUnpublished: number;
  published: number;
  allPublished: boolean;
  suspicious: number;
  cleanup: string;
};

export function getBookVisualStatus(book: BookSummaryLike): {
  percent: number;
  label: string;
  tone: BookTone;
} {
  const reviewPct =
    book.mcqs > 0
      ? Math.min(100, Math.round((book.reviewed / book.mcqs) * 100))
      : book.pages > 0 && book.aiDone > 0
        ? Math.min(100, Math.round((book.aiDone / book.pages) * 100))
        : 0;

  if (book.processing === "FAILED") {
    return { percent: reviewPct || 5, label: "PDF failed", tone: "red" };
  }
  if (book.processing === "QUEUED" || book.processing === "PROCESSING") {
    return {
      percent: reviewPct || 5,
      label: book.processing === "QUEUED" ? "Queued for PDF" : "Processing PDF",
      tone: "orange",
    };
  }
  if (!book.hasPdf && book.cleanup === "DONE") {
    return { percent: 100, label: "Published & cleaned", tone: "green" };
  }
  if (!book.hasPdf && book.pages === 0) {
    return { percent: 0, label: "Waiting for PDF", tone: "orange" };
  }
  if (book.allPublished) {
    return { percent: 100, label: "All published", tone: "green" };
  }
  if (book.pendingReview > 0) {
    return {
      percent: reviewPct,
      label: `${book.pendingReview} waiting for review`,
      tone: "blue",
    };
  }
  if (book.approvedUnpublished > 0) {
    return {
      percent: reviewPct,
      label: "Ready to publish",
      tone: "green",
    };
  }
  if (book.aiActive > 0) {
    return {
      percent: reviewPct || 25,
      label: "AI checking",
      tone: "purple",
    };
  }
  if (book.aiFailed > 0) {
    return {
      percent: reviewPct,
      label: `${book.aiFailed} pages failed AI`,
      tone: "red",
    };
  }
  if (book.mcqs === 0 && book.processing === "COMPLETED") {
    return {
      percent: 0,
      label: "Ready to generate MCQs",
      tone: "purple",
    };
  }
  return {
    percent: reviewPct,
    label: book.suspicious > 0 ? `${book.suspicious} suspicious` : "Up to date",
    tone: book.suspicious > 0 ? "purple" : "blue",
  };
}

"use client";

import { useEffect, useState } from "react";

type PdfReaderProps = {
  bookId: string;
};

type PdfResponse = {
  success: boolean;
  data?: {
    url: string;
    title: string;
  };
  error?: string;
};

export default function PdfReader({ bookId }: PdfReaderProps) {
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();

    async function loadPdf() {
      try {
        const response = await fetch(`/api/books/${bookId}/pdf-url`, {
          signal: controller.signal,
          cache: "no-store",
        });

        const result: PdfResponse = await response.json();

        if (!response.ok || !result.success || !result.data) {
          throw new Error(result.error || "Unable to load PDF.");
        }

        setPdfUrl(result.data.url);
        setTitle(result.data.title);
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;

        setError(
          err instanceof Error ? err.message : "Something went wrong."
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadPdf();

    return () => controller.abort();
  }, [bookId]);

  if (loading) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center">
        <p className="text-gray-600">Loading PDF...</p>
      </div>
    );
  }

  if (error || !pdfUrl) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center">
        <div className="rounded-xl border bg-white p-8 text-center">
          <p className="font-medium text-red-600">
            {error || "PDF unavailable"}
          </p>
        </div>
      </div>
    );
  }

  return (
    <main className="flex min-h-screen flex-col bg-gray-100">
      <header className="flex items-center justify-between gap-4 border-b bg-white px-4 py-3">
        <h1 className="truncate font-semibold text-gray-900">
          {title}
        </h1>

        <a
          href={pdfUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="shrink-0 rounded-lg bg-gray-900 px-4 py-2 text-sm text-white hover:bg-gray-700"
        >
          Open PDF
        </a>
      </header>

      <section className="flex-1">
        <iframe
          src={pdfUrl}
          title={title}
          className="h-[calc(100vh-65px)] w-full"
        />
      </section>
    </main>
  );
}

"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { uploadBookPdf } from "@/lib/storage/browser-pdf-upload";
import Modal from "@/components/ui/Modal";

type Subject = {
  id: number;
  name: string;
};
async function request<T>(
  url: string,
  options?: RequestInit
): Promise<T> {
  const response = await fetch(url, options);
  const result = (await response.json()) as ApiResponse<T>;

  if (!response.ok || !result.success || result.data === undefined) {
    throw new Error(result.error || "Request failed.");
  }

  return result.data;
}
type Book = {
  id: number;
  subjectId: number;
  title: string;
  author: string | null;
  edition: string | null;
  hasPdf: boolean;
  pdfSize: string | null;
  subject: Subject;
  _count: {
    pages: number;
  };
};

type ApiResponse<T> = {
  success: boolean;
  data?: T;
  error?: string;
};

export default function BookManager() {
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [books, setBooks] = useState<Book[]>([]);
  const [subjectId, setSubjectId] = useState("");
  const [title, setTitle] = useState("");
  const [author, setAuthor] = useState("");
  const [edition, setEdition] = useState("");

  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [activeBookId, setActiveBookId] = useState<number | null>(null);
  const [progress, setProgress] = useState(0);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [storageFull, setStorageFull] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const selectedBookRef = useRef<number | null>(null);


  const loadData = useCallback(async () => {
    try {
      const [subjectData, bookData] = await Promise.all([
        request<Subject[]>("/api/subjects"),
        request<Book[]>("/api/books"),
      ]);

      setSubjects(subjectData);
      setBooks(bookData);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not load data."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
  let active = true;

  Promise.all([
    request<Subject[]>("/api/subjects"),
    request<Book[]>("/api/books"),
  ])
    .then(([subjectData, bookData]) => {
      if (!active) return;

      setSubjects(subjectData);
      setBooks(bookData);
    })
    .catch((err) => {
      if (!active) return;

      setError(
        err instanceof Error ? err.message : "Could not load data."
      );
    })
    .finally(() => {
      if (active) {
        setLoading(false);
      }
    });

  return () => {
    active = false;
  };
}, []);
  async function createBook(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!subjectId || !title.trim()) {
      setError("Subject and book title are required.");
      return;
    }

    setCreating(true);
    setError("");
    setMessage("");

    try {
      await request<Book>("/api/books", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subjectId: Number(subjectId),
          title: title.trim(),
          author: author.trim() || null,
          edition: edition.trim() || null,
        }),
      });

      setTitle("");
      setAuthor("");
      setEdition("");
      setMessage("Book created successfully.");

      setLoading(true);
      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Book creation failed."
      );
    } finally {
      setCreating(false);
    }
  }

  async function isStorageFull() {
    const { used, limit } = await request<{ used: number; limit: number }>("/api/storage");
    return used >= limit;
  }

  async function choosePdf(bookId: number) {
    // The server checks again atomically; this only avoids a wasted file pick.
    if (await isStorageFull().catch(() => false)) {
      setStorageFull(true);
      return;
    }
    selectedBookRef.current = bookId;
    fileInputRef.current?.click();
  }

  async function handleFileChange(
    event: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = event.target.files?.[0];
    const bookId = selectedBookRef.current;

    event.target.value = "";

    if (!file || !bookId) return;

    setActiveBookId(bookId);
    setProgress(0);
    setError("");
    setMessage("");

    try {
      await uploadBookPdf({
        bookId,
        file,
        onProgress: setProgress,
      });

      setMessage(`PDF uploaded successfully for "${file.name}".`);

      setLoading(true);
      await loadData();
    } catch (err) {
      if (await isStorageFull().catch(() => false)) setStorageFull(true);
      setError(
        err instanceof Error ? err.message : "PDF upload failed."
      );
    } finally {
      setActiveBookId(null);
      selectedBookRef.current = null;
    }
  }

  const formatSize = (value: string | null) => {
    if (!value) return "Not uploaded";

    const bytes = Number(value);

    if (!Number.isFinite(bytes)) return "Unknown size";

    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">
          Book Management
        </h1>
        <p className="mt-1 text-sm text-gray-500">
          Create books and upload PDF files to Backblaze B2.
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {message && (
        <div
          role="status"
          className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-700"
        >
          {message}
        </div>
      )}

      <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
        <h2 className="mb-5 text-lg font-semibold text-gray-900">
          Create New Book
        </h2>

        <form onSubmit={createBook} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="space-y-1 text-sm font-medium text-gray-700">
              Subject *
              <select
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
                required
                className="w-full rounded-lg border border-gray-300 px-3 py-2 font-normal"
              >
                <option value="">Select subject</option>
                {subjects.map((subject) => (
                  <option key={subject.id} value={subject.id}>
                    {subject.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1 text-sm font-medium text-gray-700">
              Book Title *
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                maxLength={200}
                placeholder="Enter book title"
                className="w-full rounded-lg border border-gray-300 px-3 py-2 font-normal"
              />
            </label>

            <label className="space-y-1 text-sm font-medium text-gray-700">
              Author
              <input
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
                maxLength={120}
                placeholder="Author name"
                className="w-full rounded-lg border border-gray-300 px-3 py-2 font-normal"
              />
            </label>

            <label className="space-y-1 text-sm font-medium text-gray-700">
              Edition
              <input
                value={edition}
                onChange={(e) => setEdition(e.target.value)}
                maxLength={60}
                placeholder="e.g. 2026 Edition"
                className="w-full rounded-lg border border-gray-300 px-3 py-2 font-normal"
              />
            </label>
          </div>

          <button
            type="submit"
            disabled={creating || loading}
            className="rounded-lg bg-gray-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-gray-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {creating ? "Creating..." : "Create Book"}
          </button>
        </form>
      </section>

      <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
        <div className="mb-5 flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-gray-900">
            Books ({books.length})
          </h2>

          <button
            type="button"
            onClick={() => {
              setLoading(true);
              setError("");
              void loadData();
            }}
            disabled={loading}
            className="rounded-lg border border-gray-300 px-3 py-2 text-sm hover:bg-gray-50 disabled:opacity-50"
          >
            Refresh
          </button>
        </div>

        {loading ? (
          <p className="py-8 text-center text-sm text-gray-500">
            Loading books...
          </p>
        ) : books.length === 0 ? (
          <p className="py-8 text-center text-sm text-gray-500">
            No books found. Create your first book above.
          </p>
        ) : (
          <div className="space-y-3">
            {books.map((book) => {
              const uploading = activeBookId === book.id;

              return (
                <div
                  key={book.id}
                  className="rounded-lg border border-gray-200 p-4"
                >
                  <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div className="min-w-0">
                      <h3 className="font-semibold text-gray-900">
                        {book.title}
                      </h3>

                      <p className="mt-1 text-sm text-gray-500">
                        {book.subject.name}
                        {book.author ? ` · ${book.author}` : ""}
                        {book.edition ? ` · ${book.edition}` : ""}
                      </p>

                      <p className="mt-1 text-xs text-gray-500">
                        {book._count.pages} pages · {formatSize(book.pdfSize)}
                      </p>

                      <p className="mt-1 text-xs">
                        {book.hasPdf ? (
                          <span className="text-green-700">
                            PDF uploaded
                          </span>
                        ) : (
                          <span className="text-amber-700">
                            PDF not uploaded
                          </span>
                        )}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => void choosePdf(book.id)}
                      disabled={activeBookId !== null}
                      className="shrink-0 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {uploading
                        ? `Uploading ${progress}%`
                        : book.hasPdf ? "Replace PDF"
                          : "Upload PDF"}
                    </button>
                  </div>

                  {uploading && (
                    <div className="mt-4">
                      <div className="mb-1 flex justify-between text-xs text-gray-600">
                        <span>Uploading PDF...</span>
                        <span>{progress}%</span>
                      </div>

                      <div className="h-2 overflow-hidden rounded-full bg-gray-200">
                        <div
                          className="h-full rounded-full bg-blue-600 transition-all"
                          style={{ width: `${progress}%` }}
                        />
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {storageFull && (
        <Modal title="PDF Storage পূর্ণ" onClose={() => setStorageFull(false)}>
          সর্বোচ্চ ৫টি PDF রাখা যায়। নতুন upload-এর আগে কোনো বইয়ের সব MCQ publish করে
          Dashboard থেকে PDF cleanup করুন, অথবা অপ্রয়োজনীয় বই delete করুন।
        </Modal>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,application/pdf"
        className="hidden"
        onChange={handleFileChange}
      />
    </div>
  );
}

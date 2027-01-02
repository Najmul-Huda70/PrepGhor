"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import BookProgressCard from "./BookProgressCard";
import UploadBookModal from "./UploadBookModal";
import { apiRequest } from "./api";
import { SearchIcon, UploadIcon } from "./Icons";
import type { getDashboard } from "@/lib/services/pipeline.service";

type DashboardData = Awaited<ReturnType<typeof getDashboard>>;

export default function BookManager() {
  const router = useRouter();
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [query, setQuery] = useState("");
  const [uploadOpen, setUploadOpen] = useState(false);

  const load = useCallback(async () => {
    try {
      const next = await apiRequest<DashboardData>("/api/admin/dashboard");
      setData(next);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load books.");
    }
  }, []);

  useEffect(() => {
    const first = setTimeout(() => {
      void load();
    }, 0);
    const timer = setInterval(() => {
      void load();
    }, 5000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [load]);

  const filteredBooks = (data?.books ?? []).filter((book) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      book.title.toLowerCase().includes(q) ||
      book.subject.toLowerCase().includes(q) ||
      (book.author ?? "").toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-[28px] font-extrabold leading-tight tracking-tight text-[#012B72]">
            Books &amp; uploads
          </h1>
          <p className="mt-1 text-sm text-[#64748B]">
            {data
              ? `${data.storage.used} of ${data.storage.limit} PDF slots used`
              : "Loading storage usage..."}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setUploadOpen(true)}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#0262D9] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0152B8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0262D9]"
        >
          <UploadIcon className="h-4 w-4" />
          Upload book
        </button>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-[#F5C6C6] bg-[#FDECEC] px-4 py-3 text-sm text-[#B42318]">
          {error}
        </div>
      )}

      {notice && (
        <div role="status" className="rounded-xl border border-[#BFE8D0] bg-[#ECFBF2] px-4 py-3 text-sm text-[#136C43]">
          {notice}
        </div>
      )}

      {/* Search bar shown when there are books */}
      {(data?.books.length ?? 0) > 3 && (
        <div className="relative max-w-sm">
          <SearchIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter books by title or subject..."
            className="w-full rounded-xl border border-[#E3EAF4] bg-white py-2.5 pl-10 pr-4 text-sm text-[#012B72] outline-none transition focus:border-[#0262D9] focus:ring-2 focus:ring-[#0262D9]/15"
          />
        </div>
      )}

      {!data ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-[168px] animate-pulse rounded-2xl bg-white" />
          ))}
        </div>
      ) : filteredBooks.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#CBD7EA] bg-white p-12 text-center">
          <p className="text-sm font-semibold text-[#012B72]">
            {query ? "No books match your search." : "No books yet."}
          </p>
          <p className="mt-1 text-xs text-[#64748B]">
            {query
              ? "Try a different title or subject."
              : "Create a book and upload its PDF to begin the MCQ pipeline."}
          </p>
          {!query && (
            <button
              type="button"
              onClick={() => setUploadOpen(true)}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#0262D9] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0152B8]"
            >
              <UploadIcon className="h-4 w-4" />
              Upload book
            </button>
          )}
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredBooks.map((book) => (
            <BookProgressCard key={book.id} book={book} />
          ))}
        </div>
      )}

      {uploadOpen && (
        <UploadBookModal
          onClose={() => setUploadOpen(false)}
          onSuccess={(msg, bookId) => {
            setUploadOpen(false);
            setNotice(msg);
            void load();
            if (bookId) router.push(`/dashboard/books/${bookId}`);
          }}
        />
      )}
    </div>
  );
}

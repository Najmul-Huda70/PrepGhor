"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import Modal from "@/components/ui/Modal";
import { apiJson, apiRequest } from "./api";
import {
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  SearchIcon,
  TrashIcon,
} from "./Icons";

type BookOption = { id: number; title: string };
type TopicOption = { id: number; name: string; subject: { name: string } };
type McqRow = {
  id: number;
  questionNo: string;
  question: string;
  published: boolean;
  reviewStatus: string;
  aiCheckStatus: string;
  topic: { id: number; name: string; subject: { name: string } };
  page: { id: number; number: number; bookId: number; book: { id: number; title: string } };
  examTags: { examTag: { id: number; name: string; year: number | null } }[];
};

type McqResponse = {
  items: McqRow[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
};

const statusChip = (status: string, published: boolean) => {
  if (published) return "bg-[#E6F7EE] text-[#138552]";
  if (status === "APPROVED") return "bg-[#EEF4FC] text-[#0262D9]";
  if (status === "REJECTED") return "bg-[#FDECEC] text-[#B42318]";
  return "bg-[#FFF3DC] text-[#C96A00]";
};

export default function McqsManager({
  isAdmin,
  initialBookId,
  initialTopicId,
  initialReviewStatus = "",
  initialAiCheckStatus = "",
  initialPublished = "",
}: {
  isAdmin: boolean;
  initialBookId?: number;
  initialTopicId?: number;
  initialReviewStatus?: string;
  initialAiCheckStatus?: string;
  initialPublished?: string;
}) {
  const [books, setBooks] = useState<BookOption[]>([]);
  const [topics, setTopics] = useState<TopicOption[]>([]);
  const [items, setItems] = useState<McqRow[] | null>(null);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const [bookId, setBookId] = useState(initialBookId ? String(initialBookId) : "");
  const [topicId, setTopicId] = useState(initialTopicId ? String(initialTopicId) : "");
  const [reviewStatus, setReviewStatus] = useState(initialReviewStatus);
  const [aiCheckStatus, setAiCheckStatus] = useState(initialAiCheckStatus);
  const [published, setPublished] = useState(initialPublished);
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [page, setPage] = useState(1);

  const [deleteTarget, setDeleteTarget] = useState<McqRow | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedQuery(query);
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [query]);

  useEffect(() => {
    let active = true;
    Promise.all([
      apiRequest<BookOption[]>("/api/books"),
      apiRequest<TopicOption[]>("/api/topics"),
    ])
      .then(([b, t]) => {
        if (!active) return;
        setBooks(b);
        setTopics(t);
      })
      .catch(() => {
        // Non-blocking
      });
    return () => {
      active = false;
    };
  }, []);

  const load = useCallback(async () => {
    try {
      const params = new URLSearchParams({ page: String(page), limit: "20" });
      if (bookId) params.set("bookId", bookId);
      if (topicId) params.set("topicId", topicId);
      if (reviewStatus) params.set("reviewStatus", reviewStatus);
      if (aiCheckStatus) params.set("aiCheckStatus", aiCheckStatus);
      if (published) params.set("published", published);
      if (debouncedQuery.trim()) params.set("q", debouncedQuery.trim());

      const res = await apiRequest<McqResponse>(`/api/mcqs?${params.toString()}`);
      setItems(res.items);
      setTotal(res.pagination.total);
      setTotalPages(Math.max(1, res.pagination.totalPages));
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load MCQs.");
    }
  }, [page, bookId, topicId, reviewStatus, aiCheckStatus, published, debouncedQuery]);

  useEffect(() => {
    const t = setTimeout(() => void load(), 0);
    return () => clearTimeout(t);
  }, [load]);

  async function handleDelete() {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setDeleteTarget(null);
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await apiJson(`/api/mcqs/${target.id}`, "DELETE");
      setNotice(`Deleted MCQ #${target.id}.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete MCQ.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[28px] font-extrabold leading-tight tracking-tight text-[#012B72]">
          MCQs
        </h1>
        <p className="mt-1 text-sm text-[#64748B]">
          Search, filter, and jump straight into reviewing any question ({total.toLocaleString()} total).
        </p>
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

      {/* Filter bar */}
      <div className="grid gap-3 rounded-2xl border border-[#E3EAF4] bg-white p-4 shadow-[0_1px_2px_rgba(1,43,114,0.03)] sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <div className="relative sm:col-span-2 lg:col-span-3 xl:col-span-2">
          <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search question text or #..."
            className="w-full rounded-xl border border-[#DCE5F2] bg-white py-2 pl-9 pr-3 text-xs text-[#012B72] outline-none focus:border-[#0262D9]"
          />
        </div>

        <select
          aria-label="Filter by book"
          value={bookId}
          onChange={(e) => {
            setBookId(e.target.value);
            setPage(1);
          }}
          className="rounded-xl border border-[#DCE5F2] bg-white px-3 py-2 text-xs font-medium text-[#012B72] outline-none focus:border-[#0262D9]"
        >
          <option value="">All books</option>
          {books.map((b) => (
            <option key={b.id} value={b.id}>
              {b.title}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by topic"
          value={topicId}
          onChange={(e) => {
            setTopicId(e.target.value);
            setPage(1);
          }}
          className="rounded-xl border border-[#DCE5F2] bg-white px-3 py-2 text-xs font-medium text-[#012B72] outline-none focus:border-[#0262D9]"
        >
          <option value="">All topics</option>
          {topics.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by review status"
          value={reviewStatus}
          onChange={(e) => {
            setReviewStatus(e.target.value);
            setPage(1);
          }}
          className="rounded-xl border border-[#DCE5F2] bg-white px-3 py-2 text-xs font-medium text-[#012B72] outline-none focus:border-[#0262D9]"
        >
          <option value="">All review states</option>
          <option value="PENDING">Pending</option>
          <option value="APPROVED">Approved</option>
          <option value="REJECTED">Rejected</option>
        </select>

        <div className="flex gap-2">
          <select
            aria-label="Filter by publication"
            value={published}
            onChange={(e) => {
              setPublished(e.target.value);
              setPage(1);
            }}
            className="min-w-0 flex-1 rounded-xl border border-[#DCE5F2] bg-white px-2.5 py-2 text-xs font-medium text-[#012B72] outline-none focus:border-[#0262D9]"
          >
            <option value="">All pub</option>
            <option value="true">Published</option>
            <option value="false">Unpublished</option>
          </select>

          <select
            aria-label="Filter by AI check"
            value={aiCheckStatus}
            onChange={(e) => {
              setAiCheckStatus(e.target.value);
              setPage(1);
            }}
            className="min-w-0 flex-1 rounded-xl border border-[#DCE5F2] bg-white px-2.5 py-2 text-xs font-medium text-[#012B72] outline-none focus:border-[#0262D9]"
          >
            <option value="">All AI</option>
            <option value="SUSPICIOUS">Suspicious</option>
            <option value="FAILED">Failed</option>
            <option value="PASSED">Passed</option>
          </select>
        </div>
      </div>

      {/* Results list */}
      <section className="rounded-2xl border border-[#E3EAF4] bg-white p-5 shadow-[0_1px_2px_rgba(1,43,114,0.03)] sm:p-6">
        {items === null ? (
          <div className="h-60 animate-pulse rounded-xl bg-[#F4F7FC]" />
        ) : items.length === 0 ? (
          <p className="rounded-xl bg-[#F4F7FC] py-12 text-center text-sm text-[#64748B]">
            No MCQs match your current filters.
          </p>
        ) : (
          <div className="space-y-3">
            {items.map((mcq) => {
              const label = mcq.published
                ? "Published"
                : mcq.reviewStatus === "APPROVED"
                  ? "Approved"
                  : mcq.reviewStatus === "REJECTED"
                    ? "Rejected"
                    : "Pending";
              return (
                <div
                  key={mcq.id}
                  className="flex flex-col gap-3 rounded-xl bg-[#F4F7FC] p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B]">
                      <span className="font-semibold text-[#012B72]">
                        {mcq.page.book.title}
                      </span>
                      <span>·</span>
                      <span>Q{mcq.questionNo}</span>
                      <span>·</span>
                      <span>Page {mcq.page.number}</span>
                      <span>·</span>
                      <span>{mcq.topic.name}</span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${statusChip(
                          mcq.reviewStatus,
                          mcq.published
                        )}`}
                      >
                        {label}
                      </span>
                      {mcq.aiCheckStatus === "SUSPICIOUS" && (
                        <span className="rounded-full bg-[#F3EEFF] px-2.5 py-0.5 text-[11px] font-semibold text-[#6D3FE0]">
                          AI Suspicious
                        </span>
                      )}
                    </div>
                    <p className="line-clamp-2 text-sm font-semibold text-[#012B72]">
                      {mcq.question}
                    </p>
                    {mcq.examTags.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        {mcq.examTags.map((t) => (
                          <span
                            key={t.examTag.id}
                            className="rounded-full bg-[#EEF4FC] px-2 py-0.5 text-[11px] font-medium text-[#0262D9]"
                          >
                            {t.examTag.name}
                            {t.examTag.year ? ` ${t.examTag.year}` : ""}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <Link
                      href={`/dashboard/review/${mcq.page.bookId}?pageId=${mcq.page.id}&view=page&status=${mcq.reviewStatus}`}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#0262D9] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#0152B8]"
                    >
                      <CheckIcon className="h-3.5 w-3.5" />
                      Review
                    </Link>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(mcq)}
                        disabled={busy}
                        aria-label={`Delete MCQ ${mcq.id}`}
                        className="rounded-xl border border-[#F5C6C6] bg-white p-2 text-[#B42318] transition hover:bg-[#FDECEC] disabled:opacity-50"
                      >
                        <TrashIcon className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {totalPages > 1 && (
          <div className="mt-5 flex items-center justify-between text-xs font-medium text-[#475569]">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 rounded-xl border border-[#DCE5F2] bg-white px-3.5 py-2 hover:bg-[#F5F8FC] disabled:opacity-40"
            >
              <ChevronLeftIcon className="h-4 w-4" />
              Previous
            </button>
            <span>
              Page {page} of {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 rounded-xl border border-[#DCE5F2] bg-white px-3.5 py-2 hover:bg-[#F5F8FC] disabled:opacity-40"
            >
              Next
              <ChevronRightIcon className="h-4 w-4" />
            </button>
          </div>
        )}
      </section>

      {deleteTarget && (
        <Modal
          title={`Delete MCQ #${deleteTarget.id}?`}
          confirmLabel="Delete"
          onClose={() => setDeleteTarget(null)}
          onConfirm={() => void handleDelete()}
        >
          This permanently deletes the question and its options.
        </Modal>
      )}
    </div>
  );
}

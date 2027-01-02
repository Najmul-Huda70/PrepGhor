"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Modal from "@/components/ui/Modal";
import UploadBookModal from "./UploadBookModal";
import { apiJson, apiRequest, formatBytes } from "./api";
import {
  CheckIcon,
  ImageIcon,
  PencilIcon,
  RefreshIcon,
  SparkleIcon,
  TrashIcon,
  UploadIcon,
} from "./Icons";
import type { getBookOverview } from "@/lib/services/pipeline.service";

type BookOverview = NonNullable<Awaited<ReturnType<typeof getBookOverview>>>;
type Subject = { id: number; name: string };

export default function BookDetailClient({
  bookId,
  isAdmin,
}: {
  bookId: number;
  isAdmin: boolean;
}) {
  const router = useRouter();
  const [data, setData] = useState<BookOverview | null>(null);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busyAction, setBusyAction] = useState<string | null>(null);

  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [cleanupOpen, setCleanupOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);

  const [editTitle, setEditTitle] = useState("");
  const [editAuthor, setEditAuthor] = useState("");
  const [editEdition, setEditEdition] = useState("");
  const [editSubjectId, setEditSubjectId] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  const load = useCallback(async () => {
    try {
      const overview = await apiRequest<BookOverview>(`/api/books/${bookId}/overview`);
      setData(overview);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load book details.");
    }
  }, [bookId]);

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

  async function runAction(action: "generate" | "publish" | "retry" | "cleanup") {
    setBusyAction(action);
    setError("");
    setNotice("");
    try {
      const res = await apiJson<Record<string, unknown>>(
        `/api/books/${bookId}/actions`,
        "POST",
        { action }
      );
      if (action === "generate") {
        setNotice(`Queued ${String(res.pages ?? 0)} page(s) and ${String(res.checks ?? 0)} check(s).`);
      } else if (action === "publish") {
        setNotice(`Published ${String(res.published ?? 0)} approved MCQ(s).`);
      } else if (action === "retry") {
        setNotice("PDF processing re-queued.");
      } else if (action === "cleanup") {
        setNotice("Storage cleanup queued.");
      }
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed.");
    } finally {
      setBusyAction(null);
    }
  }

  async function openEdit() {
    if (!data) return;
    setEditTitle(data.title);
    setEditAuthor(data.author ?? "");
    setEditEdition(data.edition ?? "");
    setEditSubjectId(String(data.subjectId));
    setEditOpen(true);
    try {
      const list = await apiRequest<Subject[]>("/api/subjects");
      setSubjects(list);
    } catch {
      // Ignore; user can still edit title/author/edition
    }
  }

  async function saveEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editTitle.trim()) return;
    setSavingEdit(true);
    setError("");
    try {
      await apiJson(`/api/books/${bookId}`, "PATCH", {
        title: editTitle.trim(),
        author: editAuthor.trim() || null,
        edition: editEdition.trim() || null,
        ...(editSubjectId ? { subjectId: Number(editSubjectId) } : {}),
      });
      setEditOpen(false);
      setNotice("Book details updated.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update book.");
    } finally {
      setSavingEdit(false);
    }
  }

  async function confirmDeleteBook() {
    setDeleteOpen(false);
    setBusyAction("delete");
    setError("");
    try {
      await apiJson(`/api/books/${bookId}`, "DELETE");
      router.replace("/dashboard/books");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete book.");
      setBusyAction(null);
    }
  }

  if (!data) {
    return (
      <div className="space-y-6">
        {error ? (
          <div role="alert" className="rounded-xl border border-[#F5C6C6] bg-[#FDECEC] px-4 py-3 text-sm text-[#B42318]">
            {error}
          </div>
        ) : (
          <>
            <div className="h-14 w-64 animate-pulse rounded-xl bg-[#E6EDF7]" />
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {[0, 1, 2, 3, 4].map((i) => (
                <div key={i} className="h-28 animate-pulse rounded-2xl bg-white" />
              ))}
            </div>
          </>
        )}
      </div>
    );
  }

  const canGenerate =
    data.processing === "COMPLETED" &&
    data.cleanup !== "DONE" &&
    (data.aiDone + data.aiActive < data.pagesCount || data.stats.checkFailed > 0);
  const hasPageImages = data.pages.some((p) => p.status === "DONE" && p.hasImage);

  return (
    <div className="space-y-6">
      {/* Header & Breadcrumb */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-[28px] font-extrabold leading-tight tracking-tight text-[#012B72]">
            {data.title}
          </h1>
          <p className="mt-1 text-sm text-[#64748B]">
            <Link href="/dashboard/books" className="font-medium text-[#0262D9] hover:underline">
              Books
            </Link>
            {" / "}
            {data.subject} · {data.pagesCount} pages
            {data.hasPdf ? ` · ${formatBytes(data.pdfSize)}` : " · No PDF"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void openEdit()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE5F2] bg-white px-3.5 py-2 text-xs font-semibold text-[#334155] transition hover:bg-[#F5F8FC]"
          >
            <PencilIcon className="h-3.5 w-3.5" />
            Edit
          </button>
          {data.stats.total === 0 && (
            <button
              type="button"
              onClick={() => setUploadModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE5F2] bg-white px-3.5 py-2 text-xs font-semibold text-[#0262D9] transition hover:bg-[#F1F6FE]"
            >
              <UploadIcon className="h-3.5 w-3.5" />
              {data.hasPdf ? "Replace PDF" : "Upload PDF"}
            </button>
          )}
          {isAdmin && data.canCleanup && data.cleanup !== "QUEUED" && (
            <button
              type="button"
              onClick={() => setCleanupOpen(true)}
              disabled={busyAction !== null}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#F5C6C6] bg-[#FDECEC] px-3.5 py-2 text-xs font-semibold text-[#B42318] transition hover:bg-[#FADADA] disabled:opacity-50"
            >
              <TrashIcon className="h-3.5 w-3.5" />
              Clean PDF
            </button>
          )}
          {isAdmin && (
            <button
              type="button"
              onClick={() => setDeleteOpen(true)}
              disabled={busyAction !== null}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E3EAF4] bg-white px-3.5 py-2 text-xs font-semibold text-[#B42318] transition hover:bg-[#FDECEC] disabled:opacity-50"
            >
              <TrashIcon className="h-3.5 w-3.5" />
              Delete book
            </button>
          )}
        </div>
      </div>

      {/* Primary Action Buttons Row (matching mockup) */}
      <div className="flex flex-wrap items-center gap-3">
        <Link
          href={`/dashboard/review/${data.id}`}
          className="inline-flex items-center gap-2 rounded-xl bg-[#0262D9] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0152B8]"
        >
          <CheckIcon className="h-4 w-4" />
          Admin review
        </Link>

        <button
          type="button"
          onClick={() => void runAction("generate")}
          disabled={!canGenerate || busyAction !== null}
          className="inline-flex items-center gap-2 rounded-xl bg-[#6D3FE0] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#5A31C4] disabled:cursor-not-allowed disabled:opacity-45"
        >
          <SparkleIcon className="h-4 w-4" />
          {busyAction === "generate" || data.aiActive > 0
            ? "Generating..."
            : "Generate MCQs"}
        </button>

        <button
          type="button"
          onClick={() => void runAction("publish")}
          disabled={data.stats.approvedUnpublished === 0 || busyAction !== null}
          className="inline-flex items-center gap-2 rounded-xl bg-[#F5820A] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#DC7100] disabled:cursor-not-allowed disabled:opacity-45"
        >
          <UploadIcon className="h-4 w-4" />
          {busyAction === "publish"
            ? "Publishing..."
            : `Publish approved${data.stats.approvedUnpublished ? ` (${data.stats.approvedUnpublished})` : ""}`}
        </button>

        {hasPageImages ? (
          <Link
            href={`/reader/${data.id}`}
            className="inline-flex items-center gap-2 rounded-xl border border-[#DCE5F2] bg-white px-5 py-2.5 text-sm font-semibold text-[#0262D9] transition hover:bg-[#F1F6FE]"
          >
            <ImageIcon className="h-4 w-4" />
            View page image
          </Link>
        ) : (
          <span
            title="No processed page images available yet"
            className="inline-flex cursor-not-allowed items-center gap-2 rounded-xl border border-[#E3EAF4] bg-white px-5 py-2.5 text-sm font-semibold text-[#94A3B8]"
          >
            <ImageIcon className="h-4 w-4" />
            View page image
          </span>
        )}

        {data.processing === "FAILED" && (
          <button
            type="button"
            onClick={() => void runAction("retry")}
            disabled={busyAction !== null}
            className="inline-flex items-center gap-2 rounded-xl border border-[#F5C6C6] bg-[#FDECEC] px-4 py-2.5 text-sm font-semibold text-[#B42318] transition hover:bg-[#FADADA] disabled:opacity-50"
          >
            <RefreshIcon className="h-4 w-4" />
            Retry processing
          </button>
        )}
      </div>

      {/* Status alerts */}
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
      {data.processingError && (
        <div role="alert" className="rounded-xl border border-[#F5C6C6] bg-[#FDECEC] px-4 py-3 text-sm text-[#B42318]">
          <span className="font-semibold">Processing error:</span> {data.processingError}
        </div>
      )}
      {data.cleanupError && (
        <div role="alert" className="rounded-xl border border-[#F5C6C6] bg-[#FDECEC] px-4 py-3 text-sm text-[#B42318]">
          <span className="font-semibold">Cleanup error:</span> {data.cleanupError}
        </div>
      )}

      {/* 5 Soft-tinted Stat Cards */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-5">
        <Link
          href={`/dashboard/review/${data.id}?status=PENDING`}
          className="rounded-2xl bg-[#FFF3E3] p-5 transition hover:-translate-y-0.5 hover:shadow-sm"
        >
          <p className="text-3xl font-extrabold tracking-tight text-[#E07A00]">
            {data.stats.toReview}
          </p>
          <p className="mt-2 text-xs font-semibold text-[#1E293B]">To review</p>
        </Link>

        <Link
          href={`/dashboard/review/${data.id}?status=APPROVED`}
          className="rounded-2xl bg-[#EEF4FC] p-5 transition hover:-translate-y-0.5 hover:shadow-sm"
        >
          <p className="text-3xl font-extrabold tracking-tight text-[#0262D9]">
            {data.stats.approvedUnpublished}
          </p>
          <p className="mt-2 text-xs font-semibold text-[#1E293B]">Approved, unpublished</p>
        </Link>

        <Link
          href={`/dashboard/mcqs?bookId=${data.id}&published=true`}
          className="rounded-2xl bg-[#E8F7EE] p-5 transition hover:-translate-y-0.5 hover:shadow-sm"
        >
          <p className="text-3xl font-extrabold tracking-tight text-[#138552]">
            {data.stats.published}
          </p>
          <p className="mt-2 text-xs font-semibold text-[#1E293B]">Published</p>
        </Link>

        <Link
          href={`/dashboard/review/${data.id}?status=REJECTED`}
          className="rounded-2xl bg-[#FDECEC] p-5 transition hover:-translate-y-0.5 hover:shadow-sm"
        >
          <p className="text-3xl font-extrabold tracking-tight text-[#B42318]">
            {data.stats.rejected}
          </p>
          <p className="mt-2 text-xs font-semibold text-[#1E293B]">Rejected</p>
        </Link>

        <Link
          href={`/dashboard/review/${data.id}?aiCheckStatus=SUSPICIOUS`}
          className="rounded-2xl border border-[#E3EAF4] bg-white p-5 transition hover:-translate-y-0.5 hover:shadow-sm"
        >
          <p className="text-3xl font-extrabold tracking-tight text-[#6D3FE0]">
            {data.stats.recheckNeeded}
          </p>
          <p className="mt-2 text-xs font-semibold text-[#1E293B]">Re-check needed</p>
        </Link>
      </div>

      {/* Pipeline status line */}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-2xl border border-[#E3EAF4] bg-white px-5 py-3.5 text-xs text-[#475569]">
        <span>
          <strong className="text-[#012B72]">PDF status:</strong>{" "}
          {data.processing ?? (data.hasPdf ? "Uploaded" : "No PDF")}
        </span>
        <span>
          <strong className="text-[#012B72]">AI generation:</strong>{" "}
          {data.aiDone}/{data.pagesCount} pages
          {data.aiActive > 0 ? ` (${data.aiActive} running)` : ""}
          {data.aiFailed > 0 ? ` · ${data.aiFailed} failed` : ""}
        </span>
        <span>
          <strong className="text-[#012B72]">Cleanup:</strong> {data.cleanup}
        </span>
        {data.author && (
          <span>
            <strong className="text-[#012B72]">Author:</strong> {data.author}
          </span>
        )}
        {data.edition && (
          <span>
            <strong className="text-[#012B72]">Edition:</strong> {data.edition}
          </span>
        )}
      </div>

      {/* Topics Container */}
      <section className="rounded-2xl border border-[#E3EAF4] bg-white p-6 shadow-[0_1px_2px_rgba(1,43,114,0.03)]">
        <div className="mb-4 flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-[#012B72]">Topics</h2>
          <span className="text-xs text-[#64748B]">{data.topics.length} topic(s)</span>
        </div>

        {data.topics.length === 0 ? (
          <div className="rounded-xl bg-[#F4F7FC] px-4 py-10 text-center">
            <p className="text-sm font-medium text-[#334155]">
              No MCQs or topics extracted for this book yet.
            </p>
            <p className="mt-1 text-xs text-[#64748B]">
              {data.processing === "COMPLETED"
                ? 'Click "Generate MCQs" above to extract questions from the processed pages.'
                : data.hasPdf
                  ? "Wait for PDF processing to complete before generating MCQs."
                  : "Upload a PDF file to get started."}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {data.topics.map((topic) => (
              <div
                key={topic.id}
                className="flex flex-col gap-3 rounded-xl bg-[#F4F7FC] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-8">
                  <span className="text-sm font-bold text-[#012B72]">{topic.name}</span>
                  <span className="text-xs text-[#64748B]">
                    {topic.toReview} to review · {topic.total} total
                  </span>
                </div>
                <Link
                  href={`/dashboard/review/${data.id}?topicId=${topic.id}`}
                  className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#0262D9] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#0152B8]"
                >
                  <CheckIcon className="h-3.5 w-3.5" />
                  Admin review
                </Link>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Modals */}
      {uploadModalOpen && (
        <UploadBookModal
          mode="upload-only"
          existingBook={{ id: data.id, title: data.title, hasPdf: data.hasPdf }}
          onClose={() => setUploadModalOpen(false)}
          onSuccess={(msg) => {
            setUploadModalOpen(false);
            setNotice(msg);
            void load();
          }}
        />
      )}

      {cleanupOpen && (
        <Modal
          title="Delete PDF & page images?"
          confirmLabel="Delete files"
          onClose={() => setCleanupOpen(false)}
          onConfirm={() => {
            setCleanupOpen(false);
            void runAction("cleanup");
          }}
        >
          {data.title}: All published MCQs and book records will remain safe, but the PDF and
          page images in B2 storage will be permanently deleted.
        </Modal>
      )}

      {deleteOpen && (
        <Modal
          title="Delete entire book?"
          confirmLabel="Delete book"
          onClose={() => setDeleteOpen(false)}
          onConfirm={() => void confirmDeleteBook()}
        >
          {data.title}: This permanently removes the book, its pages, MCQs, and stored B2 files.
          This action cannot be undone.
        </Modal>
      )}

      {editOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#012B72]/35 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-label="Edit book"
        >
          <div className="w-full max-w-[30rem] rounded-2xl border border-[#E3EAF4] bg-white p-6 text-[#012B72] shadow-2xl">
            <h2 className="text-lg font-bold">Edit book</h2>
            <form onSubmit={saveEdit} className="mt-4 space-y-4">
              {subjects.length > 0 && (
                <label className="block space-y-1 text-sm font-medium text-[#334155]">
                  Subject
                  <select
                    value={editSubjectId}
                    onChange={(e) => setEditSubjectId(e.target.value)}
                    className="w-full rounded-xl border border-[#DCE5F2] px-3 py-2 text-sm text-[#012B72] outline-none focus:border-[#0262D9] focus:ring-2 focus:ring-[#0262D9]/15"
                  >
                    {subjects.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <label className="block space-y-1 text-sm font-medium text-[#334155]">
                Title *
                <input
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  required
                  className="w-full rounded-xl border border-[#DCE5F2] px-3 py-2 text-sm text-[#012B72] outline-none focus:border-[#0262D9] focus:ring-2 focus:ring-[#0262D9]/15"
                />
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block space-y-1 text-sm font-medium text-[#334155]">
                  Author
                  <input
                    value={editAuthor}
                    onChange={(e) => setEditAuthor(e.target.value)}
                    className="w-full rounded-xl border border-[#DCE5F2] px-3 py-2 text-sm text-[#012B72] outline-none focus:border-[#0262D9] focus:ring-2 focus:ring-[#0262D9]/15"
                  />
                </label>
                <label className="block space-y-1 text-sm font-medium text-[#334155]">
                  Edition
                  <input
                    value={editEdition}
                    onChange={(e) => setEditEdition(e.target.value)}
                    className="w-full rounded-xl border border-[#DCE5F2] px-3 py-2 text-sm text-[#012B72] outline-none focus:border-[#0262D9] focus:ring-2 focus:ring-[#0262D9]/15"
                  />
                </label>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditOpen(false)}
                  className="rounded-xl border border-[#DCE5F2] px-4 py-2 text-sm font-medium text-[#334155] hover:bg-[#F5F8FC]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="rounded-xl bg-[#0262D9] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0152B8] disabled:opacity-50"
                >
                  {savingEdit ? "Saving..." : "Save changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

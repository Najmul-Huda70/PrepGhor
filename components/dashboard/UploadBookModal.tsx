"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { uploadBookPdf } from "@/lib/storage/browser-pdf-upload";
import { apiJson, apiRequest, formatBytes } from "./api";
import { UploadIcon, XIcon } from "./Icons";

type Subject = { id: number; name: string };
type CreatedBook = { id: number; title: string };
type StorageInfo = { used: number; limit: number };

export default function UploadBookModal({
  mode = "create",
  existingBook,
  onClose,
  onSuccess,
}: {
  mode?: "create" | "upload-only";
  existingBook?: { id: number; title: string; hasPdf: boolean };
  onClose: () => void;
  onSuccess: (message: string, bookId?: number) => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [storage, setStorage] = useState<StorageInfo | null>(null);
  const [subjectId, setSubjectId] = useState("");
  const [title, setTitle] = useState("");
  const [author, setAuthor] = useState("");
  const [edition, setEdition] = useState("");
  const [file, setFile] = useState<File | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [stage, setStage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!dialogRef.current?.open) dialogRef.current?.showModal();
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      apiRequest<Subject[]>("/api/subjects"),
      apiRequest<StorageInfo>("/api/storage"),
    ])
      .then(([subjectList, storageInfo]) => {
        if (!active) return;
        setSubjects(subjectList);
        setStorage(storageInfo);
      })
      .catch(() => {
        // Non-blocking; submit handler will report errors cleanly.
      });
    return () => {
      active = false;
    };
  }, []);

  const storageFull = Boolean(storage && storage.used >= storage.limit);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (mode === "upload-only") {
      if (!existingBook || !file) {
        setError("Please select a PDF file to upload.");
        return;
      }
      if (storageFull) {
        setError("PDF storage is full (5/5). Clean up or delete a book first.");
        return;
      }

      setSubmitting(true);
      setProgress(0);
      setStage("Uploading PDF to storage...");
      try {
        await uploadBookPdf({
          bookId: existingBook.id,
          file,
          onProgress: setProgress,
        });
        onSuccess(`PDF uploaded for "${existingBook.title}". Processing queued.`, existingBook.id);
      } catch (err) {
        setError(err instanceof Error ? err.message : "PDF upload failed.");
        setSubmitting(false);
      }
      return;
    }

    if (!subjectId || !title.trim()) {
      setError("Subject and book title are required.");
      return;
    }
    if (file && storageFull) {
      setError("PDF storage is full (5/5). Create the book without a PDF, or free a slot first.");
      return;
    }

    setSubmitting(true);
    setProgress(0);
    setStage("Creating book...");

    let createdBook: CreatedBook | null = null;
    try {
      createdBook = await apiJson<CreatedBook>("/api/books", "POST", {
        subjectId: Number(subjectId),
        title: title.trim(),
        author: author.trim() || null,
        edition: edition.trim() || null,
      });

      if (file) {
        setStage("Uploading PDF to storage...");
        await uploadBookPdf({
          bookId: createdBook.id,
          file,
          onProgress: setProgress,
        });
        onSuccess(`Created "${createdBook.title}" and queued PDF processing.`, createdBook.id);
      } else {
        onSuccess(`Created "${createdBook.title}".`, createdBook.id);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Request failed.";
      if (createdBook) {
        setError(`Book "${createdBook.title}" was created, but PDF upload failed: ${msg}`);
      } else {
        setError(msg);
      }
      setSubmitting(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onCancel={(e) => {
        if (submitting) e.preventDefault();
      }}
      className="m-auto w-[min(94vw,34rem)] rounded-2xl border border-[#E3EAF4] bg-white p-0 text-[#012B72] shadow-2xl backdrop:bg-[#012B72]/35 backdrop:backdrop-blur-[1px]"
    >
      <div className="flex items-center justify-between border-b border-[#E6ECF5] px-6 py-4">
        <div>
          <h2 className="text-lg font-bold text-[#012B72]">
            {mode === "upload-only"
              ? existingBook?.hasPdf
                ? "Replace Book PDF"
                : "Upload Book PDF"
              : "Upload book"}
          </h2>
          {storage && (
            <p className="mt-0.5 text-xs text-[#64748B]">
              {storage.used} of {storage.limit} PDF slots used
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          disabled={submitting}
          aria-label="Close modal"
          className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#F1F5FA] disabled:opacity-40"
        >
          <XIcon className="h-5 w-5" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4 px-6 py-5">
        {storageFull && (
          <div role="alert" className="rounded-xl border border-[#F8D0A8] bg-[#FFF6EB] px-4 py-3 text-sm text-[#9A4F00]">
            PDF storage is full ({storage?.used}/{storage?.limit}). Publish & clean up a finished book or delete an unused book before uploading a new PDF.
          </div>
        )}

        {error && (
          <div role="alert" className="rounded-xl border border-[#F5C6C6] bg-[#FDECEC] px-4 py-3 text-sm text-[#B42318]">
            {error}
          </div>
        )}

        {mode === "create" ? (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block space-y-1.5 text-sm font-medium text-[#334155]">
                Subject *
                <select
                  value={subjectId}
                  onChange={(e) => setSubjectId(e.target.value)}
                  required
                  disabled={submitting}
                  className="w-full rounded-xl border border-[#DCE5F2] bg-white px-3.5 py-2.5 text-sm font-normal text-[#012B72] outline-none transition focus:border-[#0262D9] focus:ring-2 focus:ring-[#0262D9]/15"
                >
                  <option value="">Select subject</option>
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1.5 text-sm font-medium text-[#334155]">
                Book Title *
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                  maxLength={200}
                  disabled={submitting}
                  placeholder="e.g. English Grammar"
                  className="w-full rounded-xl border border-[#DCE5F2] bg-white px-3.5 py-2.5 text-sm font-normal text-[#012B72] outline-none transition focus:border-[#0262D9] focus:ring-2 focus:ring-[#0262D9]/15"
                />
              </label>

              <label className="block space-y-1.5 text-sm font-medium text-[#334155]">
                Author
                <input
                  value={author}
                  onChange={(e) => setAuthor(e.target.value)}
                  maxLength={120}
                  disabled={submitting}
                  placeholder="Optional author"
                  className="w-full rounded-xl border border-[#DCE5F2] bg-white px-3.5 py-2.5 text-sm font-normal text-[#012B72] outline-none transition focus:border-[#0262D9] focus:ring-2 focus:ring-[#0262D9]/15"
                />
              </label>

              <label className="block space-y-1.5 text-sm font-medium text-[#334155]">
                Edition
                <input
                  value={edition}
                  onChange={(e) => setEdition(e.target.value)}
                  maxLength={60}
                  disabled={submitting}
                  placeholder="e.g. 2026 Edition"
                  className="w-full rounded-xl border border-[#DCE5F2] bg-white px-3.5 py-2.5 text-sm font-normal text-[#012B72] outline-none transition focus:border-[#0262D9] focus:ring-2 focus:ring-[#0262D9]/15"
                />
              </label>
            </div>
          </>
        ) : (
          <p className="text-sm text-[#475569]">
            Select a PDF file for <span className="font-semibold text-[#012B72]">{existingBook?.title}</span>.
            {existingBook?.hasPdf && " Replacing is allowed only if this book has no MCQs yet."}
          </p>
        )}

        <div>
          <span className="mb-1.5 block text-sm font-medium text-[#334155]">
            PDF File {mode === "upload-only" ? "*" : "(optional — can upload later)"}
          </span>
          <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-[#CBD7EA] bg-[#F8FAFD] px-4 py-6 text-center transition hover:border-[#0262D9] hover:bg-[#F1F6FE]">
            <UploadIcon className="h-6 w-6 text-[#0262D9]" />
            <span className="mt-2 text-sm font-medium text-[#012B72]">
              {file ? file.name : "Click to choose a .pdf file"}
            </span>
            <span className="mt-1 text-xs text-[#64748B]">
              {file ? formatBytes(file.size) : "Max size 500 MB · Multipart direct upload to B2"}
            </span>
            <input
              type="file"
              accept=".pdf,application/pdf"
              disabled={submitting}
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="sr-only"
            />
          </label>
        </div>

        {submitting && (
          <div className="space-y-1.5 rounded-xl bg-[#F5F8FC] p-3.5">
            <div className="flex justify-between text-xs font-medium text-[#334155]">
              <span>{stage}</span>
              <span>{progress}%</span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-[#DCE5F2]">
              <div
                className="h-full rounded-full bg-[#0262D9] transition-all duration-300"
                style={{ width: `${Math.max(file ? progress : 40, 8)}%` }}
              />
            </div>
          </div>
        )}

        <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="rounded-xl border border-[#DCE5F2] bg-white px-4 py-2.5 text-sm font-medium text-[#334155] transition hover:bg-[#F5F8FC] disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting || (mode === "upload-only" && (!file || storageFull))}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0262D9] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0152B8] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <UploadIcon className="h-4 w-4" />
            {submitting
              ? file
                ? `Uploading ${progress}%`
                : "Saving..."
              : mode === "upload-only"
                ? "Upload PDF"
                : file
                  ? "Create & upload"
                  : "Create book"}
          </button>
        </div>
      </form>
    </dialog>
  );
}

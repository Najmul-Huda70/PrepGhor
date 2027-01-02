"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { apiJson, apiRequest } from "./api";
import {
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ImageIcon,
  PencilIcon,
  PlusIcon,
  SparkleIcon,
  XIcon,
} from "./Icons";

type Option = {
  sortOrder: number;
  label: string;
  text: string;
  isCorrect: boolean;
  isBookAnswer: boolean;
  isAiAnswer: boolean;
};

type Suggestion = {
  question: string;
  explanation: string;
  correctIndex: number;
  options: { label: string; text: string }[];
};

type ExamTagItem = {
  id: number;
  name: string;
  year: number | null;
};

type Mcq = {
  id: number;
  questionNo: string;
  question: string;
  explanation: string | null;
  note: string | null;
  published: boolean;
  reviewStatus: string;
  aiCheckStatus: string;
  aiCheckNote: string | null;
  aiSuggestion: Suggestion | null;
  options: Option[];
  topic: { id: number; name: string };
  examTags: { examTag: ExamTagItem }[];
  page: { id: number; number: number; imageKey: string | null };
};

type BookPageInfo = {
  id: number;
  number: number;
  hasImage: boolean;
};

type McqListResponse = {
  items: Mcq[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
};

type TopicItem = { id: number; name: string };

const statusBadgeStyle = (status: string, published: boolean) => {
  if (published) return "bg-[#E6F7EE] text-[#138552]";
  if (status === "APPROVED") return "bg-[#EEF4FC] text-[#0262D9]";
  if (status === "REJECTED") return "bg-[#FDECEC] text-[#B42318]";
  return "bg-[#FFF3DC] text-[#C96A00]";
};

function PageImageViewer({
  pages,
  activePage,
  onSelectPage,
  compact = false,
}: {
  pages: BookPageInfo[];
  activePage: BookPageInfo | null;
  onSelectPage: (pageId: number) => void;
  compact?: boolean;
}) {
  const [zoom, setZoom] = useState(100);
  const [fitWidth, setFitWidth] = useState(true);
  const [failedPageId, setFailedPageId] = useState<number | null>(null);

  const currentIdx = activePage ? pages.findIndex((p) => p.id === activePage.id) : -1;
  const totalPages = pages.length;
  const imageFailed = Boolean(activePage && failedPageId === activePage.id);

  return (
    <div className="rounded-2xl border border-[#E3EAF4] bg-white p-4 shadow-[0_1px_2px_rgba(1,43,114,0.03)]">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <p className="text-xs font-bold text-[#012B72]">
            {activePage ? `Page ${activePage.number} of ${totalPages}` : "Source page"}
          </p>
          {totalPages > 1 && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label="Previous page"
                disabled={currentIdx <= 0}
                onClick={() => currentIdx > 0 && onSelectPage(pages[currentIdx - 1].id)}
                className="rounded-lg border border-[#DCE5F2] p-1 text-[#475569] hover:bg-[#F5F8FC] disabled:opacity-35"
              >
                <ChevronLeftIcon className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                aria-label="Next page"
                disabled={currentIdx < 0 || currentIdx >= totalPages - 1}
                onClick={() =>
                  currentIdx >= 0 &&
                  currentIdx < totalPages - 1 &&
                  onSelectPage(pages[currentIdx + 1].id)
                }
                className="rounded-lg border border-[#DCE5F2] p-1 text-[#475569] hover:bg-[#F5F8FC] disabled:opacity-35"
              >
                <ChevronRightIcon className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 text-xs font-semibold text-[#0262D9]">
          <button
            type="button"
            aria-label="Zoom out"
            onClick={() => setZoom((z) => Math.max(50, z - 20))}
            className="rounded px-1.5 py-0.5 hover:bg-[#EEF4FC]"
          >
            −
          </button>
          <span className="min-w-[38px] text-center text-[#012B72]">{zoom}%</span>
          <button
            type="button"
            aria-label="Zoom in"
            onClick={() => setZoom((z) => Math.min(240, z + 20))}
            className="rounded px-1.5 py-0.5 hover:bg-[#EEF4FC]"
          >
            +
          </button>
          <button
            type="button"
            onClick={() => {
              setFitWidth((v) => !v);
              setZoom(100);
            }}
            className="ml-1 rounded-lg px-2 py-1 hover:bg-[#EEF4FC]"
          >
            {fitWidth ? "Fit width" : "Actual"}
          </button>
        </div>
      </div>

      <div
        className={`overflow-auto rounded-xl border border-[#E6ECF5] bg-[#F2F6FC] p-3 ${
          compact ? "min-h-[320px] max-h-[75vh]" : "min-h-[460px] max-h-[calc(100vh-14rem)]"
        }`}
      >
        {activePage?.hasImage && !imageFailed ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={activePage.id}
            src={`/api/pages/${activePage.id}/image`}
            alt={`Page ${activePage.number} scan`}
            onError={() => setFailedPageId(activePage.id)}
            className="mx-auto rounded-lg bg-white shadow-sm"
            style={{
              width: fitWidth ? `${zoom}%` : "auto",
              maxWidth: fitWidth ? "none" : undefined,
              height: "auto",
            }}
          />
        ) : (
          <div className="flex min-h-[300px] flex-col items-center justify-center px-6 text-center text-sm text-[#64748B]">
            <ImageIcon className="mb-2 h-8 w-8 text-[#94A3B8]" />
            <p className="font-semibold text-[#334155]">
              {imageFailed
                ? `Could not load scan image for Page ${activePage?.number ?? ""}.`
                : activePage
                  ? `No scan image available for Page ${activePage.number}.`
                  : "Select a page to view its source scan."}
            </p>
            <p className="mt-1 max-w-sm text-xs">
              {imageFailed
                ? "Check that Backblaze B2 credentials (B2_BUCKET, B2_ENDPOINT, B2_REGION, B2_KEY_ID, B2_APPLICATION_KEY) are set in .env and the file exists in storage."
                : "Page images may have been cleaned up after publishing or not processed yet."}
            </p>
            {imageFailed && activePage && (
              <button
                type="button"
                onClick={() => setFailedPageId(null)}
                className="mt-3 rounded-lg border border-[#DCE5F2] bg-white px-3 py-1.5 text-xs font-semibold text-[#0262D9] hover:bg-[#EEF4FC]"
              >
                Retry loading image
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function McqReviewCard({
  mcq,
  topics,
  allTags,
  onChanged,
  onTagsChanged,
  onViewImage,
}: {
  mcq: Mcq;
  topics: TopicItem[];
  allTags: ExamTagItem[];
  onChanged: () => Promise<void>;
  onTagsChanged: () => Promise<void>;
  onViewImage: (pageId: number) => void;
}) {
  const [question, setQuestion] = useState(mcq.question);
  const [explanation, setExplanation] = useState(mcq.explanation ?? "");
  const [options, setOptions] = useState<Option[]>(mcq.options);
  const [topicId, setTopicId] = useState(mcq.topic.id);
  const [tags, setTags] = useState<ExamTagItem[]>(mcq.examTags.map((t) => t.examTag));
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [editingOptions, setEditingOptions] = useState(false);

  // Add tag inputs
  const [tagNameInput, setTagNameInput] = useState("");
  const [tagYearInput, setTagYearInput] = useState("");
  const [addingTag, setAddingTag] = useState(false);

  // Inline edit tag modal/row
  const [editingTag, setEditingTag] = useState<ExamTagItem | null>(null);
  const [editTagName, setEditTagName] = useState("");
  const [editTagYear, setEditTagYear] = useState("");

  async function run(work: () => Promise<unknown>) {
    setBusy(true);
    setError("");
    try {
      await work();
      setDirty(false);
      setEditingOptions(false);
      await onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed.");
    } finally {
      setBusy(false);
    }
  }

  const updateOptions = (next: Option[]) => {
    setOptions(next);
    setDirty(true);
  };

  const save = () =>
    apiJson(`/api/mcqs/${mcq.id}`, "PATCH", {
      question,
      topicId,
      explanation: explanation.trim() || null,
      options: options.map(({ sortOrder, label, text, isCorrect, isBookAnswer, isAiAnswer }) => ({
        sortOrder,
        label,
        text,
        isCorrect,
        isBookAnswer,
        isAiAnswer,
      })),
      examTagIds: tags.map((t) => t.id),
    });

  const review = (action: "approve" | "reject" | "recheck") =>
    apiJson(`/api/mcqs/${mcq.id}/review`, "POST", { action });

  function applySuggestion(s: Suggestion) {
    setQuestion(s.question);
    setExplanation(s.explanation);
    updateOptions(
      s.options.map((o, i) => ({
        sortOrder: i + 1,
        label: o.label,
        text: o.text,
        isCorrect: i === s.correctIndex,
        isBookAnswer: mcq.options[i]?.isBookAnswer ?? false,
        isAiAnswer: i === s.correctIndex,
      }))
    );
  }

  async function handleAddTag() {
    const cleanName = tagNameInput.trim();
    if (!cleanName) return;
    const cleanYear = tagYearInput.trim() ? Number(tagYearInput.trim()) : null;
    if (cleanYear !== null && (!Number.isInteger(cleanYear) || cleanYear < 1950 || cleanYear > 2100)) {
      setError("Year must be between 1950 and 2100.");
      return;
    }

    setAddingTag(true);
    setError("");
    try {
      let matched = allTags.find(
        (t) =>
          t.name.toLowerCase() === cleanName.toLowerCase() &&
          (t.year ?? null) === cleanYear
      );

      if (!matched) {
        matched = await apiJson<ExamTagItem>("/api/exam-tags", "POST", {
          name: cleanName,
          year: cleanYear,
        });
        await onTagsChanged();
      }

      if (!tags.some((t) => t.id === matched!.id)) {
        setTags((prev) => [...prev, matched!]);
        setDirty(true);
      }

      setTagNameInput("");
      setTagYearInput("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add exam tag.");
    } finally {
      setAddingTag(false);
    }
  }

  function removeTag(tagId: number) {
    setTags((prev) => prev.filter((t) => t.id !== tagId));
    setDirty(true);
  }

  async function saveEditedTag() {
    if (!editingTag || !editTagName.trim()) return;
    const yearVal = editTagYear.trim() ? Number(editTagYear.trim()) : null;
    if (yearVal !== null && (!Number.isInteger(yearVal) || yearVal < 1950 || yearVal > 2100)) {
      setError("Year must be between 1950 and 2100.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const updated = await apiJson<ExamTagItem>(`/api/exam-tags/${editingTag.id}`, "PATCH", {
        name: editTagName.trim(),
        year: yearVal,
      });
      setTags((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
      setEditingTag(null);
      await onTagsChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update exam tag.");
    } finally {
      setBusy(false);
    }
  }

  const badgeLabel = mcq.published
    ? "Published"
    : mcq.reviewStatus === "APPROVED"
      ? "Approved"
      : mcq.reviewStatus === "REJECTED"
        ? "Rejected"
        : "Pending";

  return (
    <article className="space-y-4 rounded-2xl border border-[#E3EAF4] bg-white p-5 shadow-[0_1px_2px_rgba(1,43,114,0.03)] sm:p-6">
      {/* Top meta line */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold text-[#5C6B82]">
          Question {mcq.questionNo} · Page {mcq.page.number} · {mcq.topic.name}
          {mcq.aiCheckStatus !== "PASSED" && mcq.aiCheckStatus !== "PENDING" && (
            <span className="ml-2 rounded-full bg-[#F3EEFF] px-2 py-0.5 text-[11px] font-semibold text-[#6D3FE0]">
              AI: {mcq.aiCheckStatus}
            </span>
          )}
        </p>
        <span
          className={`rounded-full px-3 py-1 text-xs font-semibold ${statusBadgeStyle(
            mcq.reviewStatus,
            mcq.published
          )}`}
        >
          {badgeLabel}
        </span>
      </div>

      {/* Notes / AI warning */}
      {[mcq.note, mcq.aiCheckNote].filter(Boolean).map((note, idx) => (
        <div
          key={`${idx}-${note}`}
          className="rounded-xl border border-[#F8DFAA] bg-[#FFF8EB] px-3.5 py-2.5 text-xs font-medium text-[#8C5200]"
        >
          {note}
        </div>
      ))}

      {mcq.aiSuggestion && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#D8CCFA] bg-[#F5F1FF] px-3.5 py-2.5">
          <div className="flex items-center gap-2 text-xs font-medium text-[#4F2BA8]">
            <SparkleIcon className="h-4 w-4 shrink-0" />
            <span>AI suggested an update for this MCQ.</span>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => applySuggestion(mcq.aiSuggestion!)}
            className="rounded-lg bg-[#6D3FE0] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#5A31C4] disabled:opacity-50"
          >
            Apply suggestion
          </button>
        </div>
      )}

      {/* Editable question */}
      <div>
        <textarea
          aria-label="Question text"
          rows={Math.max(1, Math.ceil(question.length / 80))}
          value={question}
          onChange={(e) => {
            setQuestion(e.target.value);
            setDirty(true);
          }}
          className="w-full resize-none rounded-xl border border-transparent bg-transparent px-1 py-1 text-base font-bold leading-snug text-[#012B72] outline-none transition hover:border-[#DCE5F2] focus:border-[#0262D9] focus:bg-[#F8FAFD] focus:px-3 focus:ring-2 focus:ring-[#0262D9]/15"
        />
      </div>

      {/* Options */}
      <div className="space-y-2.5">
        {options.map((option, i) => {
          const badges = [
            option.isCorrect ? "Correct" : null,
            option.isBookAnswer ? "Book" : null,
            option.isAiAnswer ? "AI" : null,
          ].filter(Boolean);

          return (
            <div
              key={option.sortOrder}
              className={`flex flex-col gap-2 rounded-xl px-4 py-3 transition sm:flex-row sm:items-center sm:justify-between ${
                option.isCorrect
                  ? "bg-[#E6F7EE] text-[#0D5A36]"
                  : "bg-[#F4F7FC] text-[#1E293B]"
              }`}
            >
              <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
                <input
                  type="radio"
                  name={`correct-${mcq.id}`}
                  checked={option.isCorrect}
                  onChange={() =>
                    updateOptions(options.map((o, j) => ({ ...o, isCorrect: i === j })))
                  }
                  className="h-4 w-4 shrink-0 accent-[#138552]"
                />
                <span className="shrink-0 text-sm font-bold">{option.label}.</span>
                {editingOptions ? (
                  <input
                    value={option.text}
                    onChange={(e) =>
                      updateOptions(
                        options.map((o, j) =>
                          i === j ? { ...o, text: e.target.value } : o
                        )
                      )
                    }
                    className="min-w-0 flex-1 rounded-lg border border-[#CBD7EA] bg-white px-2.5 py-1 text-sm text-[#012B72] outline-none focus:border-[#0262D9]"
                  />
                ) : (
                  <span className={`truncate text-sm ${option.isCorrect ? "font-semibold" : "font-medium"}`}>
                    {option.text}
                  </span>
                )}
              </label>

              <div className="flex shrink-0 items-center gap-2 pl-7 sm:pl-0">
                {badges.length > 0 && (
                  <span
                    className={`inline-flex items-center gap-1 text-xs font-semibold ${
                      option.isCorrect ? "text-[#138552]" : "text-[#475569]"
                    }`}
                  >
                    {option.isCorrect && <CheckIcon className="h-3.5 w-3.5" />}
                    {badges.join(" · ")}
                  </span>
                )}
              </div>
            </div>
          );
        })}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
          <button
            type="button"
            onClick={() => setEditingOptions((v) => !v)}
            className="text-xs font-semibold text-[#0262D9] hover:underline"
          >
            {editingOptions ? "Done editing options" : "Edit option text"}
          </button>

          {topics.length > 0 && (
            <label className="flex items-center gap-2 text-xs text-[#64748B]">
              <span>Topic:</span>
              <select
                value={topicId}
                onChange={(e) => {
                  setTopicId(Number(e.target.value));
                  setDirty(true);
                }}
                className="rounded-lg border border-[#DCE5F2] bg-white px-2.5 py-1 text-xs font-medium text-[#012B72] outline-none focus:border-[#0262D9]"
              >
                {topics.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      </div>

      {/* Explanation */}
      <div className="rounded-xl bg-[#F4F7FC] px-4 py-3">
        <label className="block">
          <span className="text-[11px] font-semibold text-[#5C6B82]">Explanation</span>
          <textarea
            rows={2}
            placeholder="Write explanation (Bengali or English)..."
            value={explanation}
            onChange={(e) => {
              setExplanation(e.target.value);
              setDirty(true);
            }}
            className="mt-1 w-full resize-y bg-transparent text-sm leading-relaxed text-[#1E293B] outline-none placeholder:text-[#94A3B8]"
          />
        </label>
      </div>

      {/* Asked in (Exam tags) */}
      <div className="space-y-2.5">
        <p className="text-xs font-semibold text-[#5C6B82]">Asked in</p>

        {tags.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {tags.map((tag) => (
              <span
                key={tag.id}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#EEF4FC] px-3 py-1.5 text-xs font-semibold text-[#0262D9]"
              >
                <span>
                  {tag.name}
                  {tag.year ? ` · ${tag.year}` : ""}
                </span>
                <button
                  type="button"
                  aria-label={`Edit tag ${tag.name}`}
                  onClick={() => {
                    setEditingTag(tag);
                    setEditTagName(tag.name);
                    setEditTagYear(tag.year ? String(tag.year) : "");
                  }}
                  className="rounded-full p-0.5 text-[#0262D9]/80 hover:bg-[#DCE9FC] hover:text-[#012B72]"
                >
                  <PencilIcon className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  aria-label={`Remove tag ${tag.name}`}
                  onClick={() => removeTag(tag.id)}
                  className="rounded-full p-0.5 text-[#0262D9]/80 hover:bg-[#DCE9FC] hover:text-[#B42318]"
                >
                  <XIcon className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
        )}

        {editingTag && (
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#BFD2F2] bg-[#F4F8FF] p-2.5">
            <input
              value={editTagName}
              onChange={(e) => setEditTagName(e.target.value)}
              placeholder="Exam name"
              className="min-w-[140px] flex-1 rounded-lg border border-[#DCE5F2] bg-white px-2.5 py-1.5 text-xs text-[#012B72]"
            />
            <input
              value={editTagYear}
              onChange={(e) => setEditTagYear(e.target.value)}
              placeholder="Year"
              type="number"
              className="w-24 rounded-lg border border-[#DCE5F2] bg-white px-2.5 py-1.5 text-xs text-[#012B72]"
            />
            <button
              type="button"
              onClick={() => void saveEditedTag()}
              disabled={busy}
              className="rounded-lg bg-[#0262D9] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0152B8]"
            >
              Update
            </button>
            <button
              type="button"
              onClick={() => setEditingTag(null)}
              className="rounded-lg border border-[#DCE5F2] bg-white px-2.5 py-1.5 text-xs text-[#475569]"
            >
              Cancel
            </button>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <input
            list={`exam-tags-${mcq.id}`}
            value={tagNameInput}
            onChange={(e) => setTagNameInput(e.target.value)}
            placeholder="Exam or place"
            className="min-w-[160px] flex-1 rounded-xl border border-[#DCE5F2] bg-white px-3 py-2 text-xs text-[#012B72] outline-none focus:border-[#0262D9]"
          />
          <datalist id={`exam-tags-${mcq.id}`}>
            {Array.from(new Set(allTags.map((t) => t.name))).map((name) => (
              <option key={name} value={name} />
            ))}
          </datalist>
          <input
            type="number"
            min={1950}
            max={2100}
            value={tagYearInput}
            onChange={(e) => setTagYearInput(e.target.value)}
            placeholder="Year"
            className="w-24 rounded-xl border border-[#DCE5F2] bg-white px-3 py-2 text-xs text-[#012B72] outline-none focus:border-[#0262D9]"
          />
          <button
            type="button"
            onClick={() => void handleAddTag()}
            disabled={addingTag || !tagNameInput.trim()}
            className="inline-flex items-center gap-1 rounded-xl bg-[#EEF4FC] px-3.5 py-2 text-xs font-semibold text-[#0262D9] transition hover:bg-[#DCE9FC] disabled:opacity-45"
          >
            <PlusIcon className="h-3.5 w-3.5" />
            Add
          </button>
        </div>
      </div>

      {dirty && (
        <p className="text-xs font-medium text-[#C96A00]">
          Unsaved changes — press Save before approving. Saving resets approval status to Pending.
        </p>
      )}

      {error && (
        <p role="alert" className="rounded-xl bg-[#FDECEC] px-3.5 py-2 text-xs font-medium text-[#B42318]">
          {error}
        </p>
      )}

      {/* Action bar (matching mockups) */}
      <div className="flex flex-wrap items-center gap-2.5 pt-1">
        <button
          type="button"
          disabled={busy || dirty}
          onClick={() => void run(() => review("approve"))}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#138552] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#0F6E43] disabled:cursor-not-allowed disabled:opacity-45"
        >
          <CheckIcon className="h-3.5 w-3.5" />
          Approve
        </button>

        <button
          type="button"
          disabled={busy || dirty}
          onClick={() => void run(() => review("reject"))}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#FDECEC] px-4 py-2 text-xs font-semibold text-[#B42318] transition hover:bg-[#FADADA] disabled:cursor-not-allowed disabled:opacity-45"
        >
          <XIcon className="h-3.5 w-3.5" />
          Reject
        </button>

        <button
          type="button"
          disabled={busy || !dirty}
          onClick={() => void run(save)}
          className={`inline-flex items-center gap-1.5 rounded-xl border px-4 py-2 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-45 ${
            dirty
              ? "border-[#0262D9] bg-[#0262D9] text-white hover:bg-[#0152B8]"
              : "border-[#DCE5F2] bg-white text-[#334155] hover:bg-[#F5F8FC]"
          }`}
        >
          <PencilIcon className="h-3.5 w-3.5" />
          Save
        </button>

        <button
          type="button"
          disabled={busy || dirty}
          onClick={() => void run(() => review("recheck"))}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE5F2] bg-white px-4 py-2 text-xs font-semibold text-[#6D3FE0] transition hover:bg-[#F5F1FF] disabled:cursor-not-allowed disabled:opacity-45"
        >
          <SparkleIcon className="h-3.5 w-3.5" />
          AI re-check
        </button>

        <button
          type="button"
          onClick={() => onViewImage(mcq.page.id)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE5F2] bg-white px-4 py-2 text-xs font-semibold text-[#0262D9] transition hover:bg-[#EEF4FC]"
        >
          <ImageIcon className="h-3.5 w-3.5" />
          View page image
        </button>
      </div>
    </article>
  );
}

export default function ReviewPanel({
  bookId,
  bookTitle,
  subjectId,
  bookPages,
  initialTopicId,
  initialPageId,
  initialView = "topic",
  initialStatus = "",
  initialAiCheckStatus = "",
}: {
  bookId: number;
  bookTitle: string;
  subjectId: number;
  bookPages: BookPageInfo[];
  initialTopicId?: number;
  initialPageId?: number;
  initialView?: "topic" | "page";
  initialStatus?: string;
  initialAiCheckStatus?: string;
}) {
  const [viewMode, setViewMode] = useState<"topic" | "page">(initialView);
  const [topicId, setTopicId] = useState<string>(initialTopicId ? String(initialTopicId) : "");
  const [selectedPageId, setSelectedPageId] = useState<number | null>(
    initialPageId ?? bookPages[0]?.id ?? null
  );
  const [status, setStatus] = useState<string>(
    initialStatus || (initialAiCheckStatus ? "" : "PENDING")
  );
  const [aiCheckStatus, setAiCheckStatus] = useState<string>(initialAiCheckStatus);
  const [page, setPage] = useState(1);

  const [items, setItems] = useState<Mcq[] | null>(null);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [topics, setTopics] = useState<TopicItem[]>([]);
  const [allTags, setAllTags] = useState<ExamTagItem[]>([]);
  const [error, setError] = useState("");
  const [modalPageId, setModalPageId] = useState<number | null>(null);

  const loadTags = useCallback(async () => {
    try {
      const list = await apiRequest<ExamTagItem[]>("/api/exam-tags");
      setAllTags(list);
    } catch {
      // Non-blocking
    }
  }, []);

  const load = useCallback(async () => {
    try {
      const params = new URLSearchParams({
        bookId: String(bookId),
        page: String(page),
        limit: "20",
      });
      if (viewMode === "topic" && topicId) params.set("topicId", topicId);
      if (viewMode === "page" && selectedPageId) params.set("pageId", String(selectedPageId));
      if (status) params.set("reviewStatus", status);
      if (aiCheckStatus) params.set("aiCheckStatus", aiCheckStatus);

      const [mcqData, topicList] = await Promise.all([
        apiRequest<McqListResponse>(`/api/mcqs?${params.toString()}`),
        apiRequest<TopicItem[]>(`/api/topics?subjectId=${subjectId}`),
      ]);
      setItems(mcqData.items);
      setTotal(mcqData.pagination.total);
      setTotalPages(Math.max(1, mcqData.pagination.totalPages));
      setTopics(topicList);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load MCQs.");
    }
  }, [bookId, subjectId, page, viewMode, topicId, selectedPageId, status, aiCheckStatus]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void load();
      void loadTags();
    }, 0);
    return () => clearTimeout(timer);
  }, [load, loadTags]);

  const activeTopicName = topicId
    ? topics.find((t) => String(t.id) === topicId)?.name
    : undefined;
  const activePageInfo =
    bookPages.find((p) => p.id === selectedPageId) ?? bookPages[0] ?? null;

  const heading =
    viewMode === "page"
      ? activePageInfo
        ? `Review: Page ${activePageInfo.number}`
        : "Review by page"
      : activeTopicName
        ? `Review: ${activeTopicName}`
        : `Review: ${bookTitle}`;

  const subtitle =
    viewMode === "page"
      ? `${bookTitle} · question and source side by side`
      : `${bookTitle} · ${total} matching`;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-[28px] font-extrabold leading-tight tracking-tight text-[#012B72]">
            {heading}
          </h1>
          <p className="mt-1 text-sm text-[#64748B]">
            <Link href={`/dashboard/books/${bookId}`} className="font-medium text-[#0262D9] hover:underline">
              {bookTitle}
            </Link>
            {" · "}
            {subtitle.replace(`${bookTitle} · `, "")}
          </p>
        </div>
      </div>

      {/* Mode toggle + filters */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="inline-flex w-fit rounded-xl border border-[#DCE5F2] bg-white p-1">
          <button
            type="button"
            onClick={() => {
              setViewMode("topic");
              setPage(1);
            }}
            className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition ${
              viewMode === "topic"
                ? "bg-[#0262D9] text-white shadow-sm"
                : "text-[#334155] hover:bg-[#F5F8FC]"
            }`}
          >
            By topic
          </button>
          <button
            type="button"
            onClick={() => {
              setViewMode("page");
              setPage(1);
              if (!selectedPageId && bookPages[0]) setSelectedPageId(bookPages[0].id);
            }}
            className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition ${
              viewMode === "page"
                ? "bg-[#0262D9] text-white shadow-sm"
                : "text-[#334155] hover:bg-[#F5F8FC]"
            }`}
          >
            By page
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {viewMode === "topic" ? (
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
          ) : (
            <select
              aria-label="Select page"
              value={selectedPageId ?? ""}
              onChange={(e) => {
                setSelectedPageId(Number(e.target.value));
                setPage(1);
              }}
              className="rounded-xl border border-[#DCE5F2] bg-white px-3 py-2 text-xs font-medium text-[#012B72] outline-none focus:border-[#0262D9]"
            >
              {bookPages.map((p) => (
                <option key={p.id} value={p.id}>
                  Page {p.number}
                </option>
              ))}
            </select>
          )}

          <select
            aria-label="Filter by review status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-[#DCE5F2] bg-white px-3 py-2 text-xs font-medium text-[#012B72] outline-none focus:border-[#0262D9]"
          >
            <option value="PENDING">Pending review</option>
            <option value="APPROVED">Approved</option>
            <option value="REJECTED">Rejected</option>
            <option value="">All statuses</option>
          </select>

          <select
            aria-label="Filter by AI check status"
            value={aiCheckStatus}
            onChange={(e) => {
              setAiCheckStatus(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-[#DCE5F2] bg-white px-3 py-2 text-xs font-medium text-[#012B72] outline-none focus:border-[#0262D9]"
          >
            <option value="">All AI checks</option>
            <option value="SUSPICIOUS">Suspicious only</option>
            <option value="FAILED">AI check failed</option>
            <option value="PASSED">AI passed</option>
            <option value="PENDING">AI pending</option>
          </select>
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-[#F5C6C6] bg-[#FDECEC] px-4 py-3 text-sm text-[#B42318]">
          {error}
        </div>
      )}

      {/* Workspace */}
      <div
        className={
          viewMode === "page"
            ? "grid items-start gap-6 xl:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]"
            : "max-w-4xl"
        }
      >
        <div className="space-y-4">
          {items === null ? (
            <div className="h-80 animate-pulse rounded-2xl bg-white" />
          ) : items.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#CBD7EA] bg-white px-6 py-12 text-center">
              <p className="text-sm font-semibold text-[#012B72]">No MCQs match this filter.</p>
              <p className="mt-1 text-xs text-[#64748B]">
                Try switching the status filter to &ldquo;All statuses&rdquo; or selecting another{" "}
                {viewMode === "topic" ? "topic" : "page"}.
              </p>
            </div>
          ) : (
            items.map((mcq) => (
              <McqReviewCard
                key={`${mcq.id}-${mcq.question}-${mcq.reviewStatus}-${mcq.aiCheckStatus}-${mcq.published}-${mcq.examTags.map((t) => t.examTag.id).join(",")}`}
                mcq={mcq}
                topics={topics}
                allTags={allTags}
                onChanged={load}
                onTagsChanged={loadTags}
                onViewImage={(pid) => {
                  if (viewMode === "page") {
                    setSelectedPageId(pid);
                  } else {
                    setModalPageId(pid);
                  }
                }}
              />
            ))
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-2 text-xs font-medium text-[#475569]">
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
        </div>

        {/* Sticky side-by-side Page Scan Viewer in "By page" mode */}
        {viewMode === "page" && (
          <div className="xl:sticky xl:top-6">
            <PageImageViewer
              pages={bookPages}
              activePage={activePageInfo}
              onSelectPage={(pid) => {
                setSelectedPageId(pid);
                setPage(1);
              }}
            />
          </div>
        )}
      </div>

      {/* Modal Page Image Viewer in "By topic" mode */}
      {modalPageId !== null && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#012B72]/40 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-label="Page image viewer"
        >
          <div className="w-full max-w-4xl">
            <div className="mb-2 flex justify-end">
              <button
                type="button"
                onClick={() => setModalPageId(null)}
                aria-label="Close page image"
                className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-2 text-xs font-semibold text-[#012B72] shadow-md hover:bg-[#F5F8FC]"
              >
                <XIcon className="h-4 w-4" />
                Close
              </button>
            </div>
            <PageImageViewer
              compact
              pages={bookPages}
              activePage={bookPages.find((p) => p.id === modalPageId) ?? null}
              onSelectPage={setModalPageId}
            />
          </div>
        </div>
      )}
    </div>
  );
}

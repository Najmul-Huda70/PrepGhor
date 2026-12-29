"use client";

import { useCallback, useEffect, useState } from "react";

type Option = {
  sortOrder: number; label: string; text: string;
  isCorrect: boolean; isBookAnswer: boolean; isAiAnswer: boolean;
};
type Suggestion = {
  question: string; explanation: string; correctIndex: number;
  options: { label: string; text: string }[];
};
type Mcq = {
  id: number; questionNo: string; question: string; explanation: string | null;
  note: string | null; published: boolean; reviewStatus: string;
  aiCheckStatus: string; aiCheckNote: string | null; aiSuggestion: Suggestion | null;
  options: Option[];
  topic: { id: number; name: string };
  examTags: { examTag: { id: number; name: string; year: number | null } }[];
  page: { id: number; number: number; imageKey: string | null };
};

async function api(url: string, method = "GET", body?: unknown) {
  const response = await fetch(url, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const result = await response.json();
  if (!result.success) throw new Error(result.error ?? "Request failed.");
  return result.data;
}

const field = "w-full rounded-lg border border-gray-300 px-3 py-2 text-sm";
const button = "rounded-lg border border-gray-300 px-3 py-1.5 text-sm disabled:opacity-40";

function McqCard({ mcq, topics, onChanged }: {
  mcq: Mcq; topics: { id: number; name: string }[]; onChanged: () => Promise<void>;
}) {
  const [question, setQuestion] = useState(mcq.question);
  const [explanation, setExplanation] = useState(mcq.explanation ?? "");
  const [options, setOptions] = useState(mcq.options);
  const [topicId, setTopicId] = useState(mcq.topic.id);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function run(work: () => Promise<unknown>) {
    setBusy(true);
    setError("");
    try {
      await work();
      setDirty(false);
      await onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed.");
    } finally {
      setBusy(false);
    }
  }

  const edit = (next: Option[]) => { setOptions(next); setDirty(true); };
  const save = () => api(`/api/mcqs/${mcq.id}`, "PATCH", {
    question, topicId,
    explanation: explanation.trim() || null,
    options: options.map(({ sortOrder, label, text, isCorrect, isBookAnswer, isAiAnswer }) =>
      ({ sortOrder, label, text, isCorrect, isBookAnswer, isAiAnswer })),
  });
  const review = (action: string) =>
    api(`/api/mcqs/${mcq.id}/review`, "POST", { action });

  // Fills the form only; nothing is saved until the admin presses Save.
  function applySuggestion(s: Suggestion) {
    setQuestion(s.question);
    setExplanation(s.explanation);
    edit(s.options.map((o, i) => ({
      sortOrder: i + 1, label: o.label, text: o.text,
      isCorrect: i === s.correctIndex,
      isBookAnswer: mcq.options[i]?.isBookAnswer ?? false,
      isAiAnswer: i === s.correctIndex,
    })));
  }

  return (
    <article className="space-y-3 rounded-xl border border-gray-200 bg-white p-4">
      <p className="text-xs text-gray-500">
        #{mcq.id} · প্রশ্ন {mcq.questionNo} · Page {mcq.page.number} · {mcq.reviewStatus}
        {mcq.published ? " · Published" : ""} · AI: {mcq.aiCheckStatus}
        {mcq.examTags.map((t) => ` · ${t.examTag.name} ${t.examTag.year ?? ""}`)}
      </p>
      {[mcq.note, mcq.aiCheckNote].filter(Boolean).map((note) => (
        <p key={note} className="rounded-lg bg-amber-50 p-2 text-sm text-amber-800">{note}</p>
      ))}
      {mcq.page.imageKey && (
        <a className="text-sm text-blue-600" target="_blank" rel="noreferrer"
          href={`/api/pages/${mcq.page.id}/image`}>Page image দেখুন</a>
      )}
      <textarea aria-label="Question" className={field} value={question}
        onChange={(e) => { setQuestion(e.target.value); setDirty(true); }} />
      {options.map((option, i) => (
        <label key={option.sortOrder} className="flex items-center gap-2">
          <input type="radio" name={`correct-${mcq.id}`} checked={option.isCorrect}
            onChange={() => edit(options.map((o, j) => ({ ...o, isCorrect: i === j })))} />
          <span className="w-6 text-sm">{option.label}</span>
          <input className={field} value={option.text}
            onChange={(e) => edit(options.map((o, j) => (i === j ? { ...o, text: e.target.value } : o)))} />
        </label>
      ))}
      <textarea aria-label="Explanation" placeholder="Explanation" className={field} value={explanation}
        onChange={(e) => { setExplanation(e.target.value); setDirty(true); }} />
      <select aria-label="Topic" className={field} value={topicId}
        onChange={(e) => { setTopicId(Number(e.target.value)); setDirty(true); }}>
        {topics.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
      </select>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <button className={button} disabled={busy || !dirty} onClick={() => run(save)}>Save</button>
        <button className={button} disabled={busy || dirty} onClick={() => run(() => review("approve"))}>Approve</button>
        <button className={button} disabled={busy || dirty} onClick={() => run(() => review("reject"))}>Reject</button>
        <button className={button} disabled={busy || dirty} onClick={() => run(() => review("recheck"))}>AI re-check</button>
        {mcq.aiSuggestion && (
          <button className={button} disabled={busy} onClick={() => applySuggestion(mcq.aiSuggestion!)}>
            AI suggestion বসান
          </button>
        )}
      </div>
    </article>
  );
}

export default function ReviewPanel({ bookId, subjectId }: { bookId: number; subjectId: number }) {
  const [items, setItems] = useState<Mcq[] | null>(null);
  const [topics, setTopics] = useState<{ id: number; name: string }[]>([]);
  const [status, setStatus] = useState("PENDING");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const [data, topicList] = await Promise.all([
        api(`/api/mcqs?bookId=${bookId}&page=${page}&limit=20${status ? `&reviewStatus=${status}` : ""}`),
        api(`/api/topics?subjectId=${subjectId}`),
      ]);
      setItems(data.items);
      setTotalPages(Math.max(1, data.pagination.totalPages));
      setTopics(topicList);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load.");
    }
  }, [bookId, subjectId, page, status]);

  useEffect(() => {
    const timer = setTimeout(load, 0);
    return () => clearTimeout(timer);
  }, [load]);

  return (
    <div className="space-y-4">
      <select aria-label="Filter" className={field} value={status}
        onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
        <option value="PENDING">Review বাকি</option>
        <option value="APPROVED">Approved</option>
        <option value="REJECTED">Rejected</option>
        <option value="">সব</option>
      </select>
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      {items?.length === 0 && <p className="text-sm text-gray-500">এখানে কোনো MCQ নেই।</p>}
      {items?.map((mcq) => (
        // updated content remounts the card with fresh values
        <McqCard key={`${mcq.id}-${mcq.question}-${mcq.reviewStatus}-${mcq.aiCheckStatus}`}
          mcq={mcq} topics={topics} onChanged={load} />
      ))}
      <div className="flex items-center justify-between text-sm">
        <button className={button} disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
        <span>{page} / {totalPages}</span>
        <button className={button} disabled={page >= totalPages} onClick={() => setPage(page + 1)}>Next</button>
      </div>
    </div>
  );
}

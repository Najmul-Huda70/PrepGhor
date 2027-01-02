"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import Modal from "@/components/ui/Modal";
import { apiJson, apiRequest } from "./api";
import { PencilIcon, PlusIcon, SearchIcon, TrashIcon } from "./Icons";

type SubjectOption = { id: number; name: string };
type TopicRow = {
  id: number;
  subjectId: number;
  name: string;
  subject: SubjectOption;
  _count: { mcqs: number };
};

export default function TopicsManager({
  isAdmin,
  initialSubjectId,
}: {
  isAdmin: boolean;
  initialSubjectId?: number;
}) {
  const [subjects, setSubjects] = useState<SubjectOption[]>([]);
  const [topics, setTopics] = useState<TopicRow[] | null>(null);
  const [filterSubjectId, setFilterSubjectId] = useState(
    initialSubjectId ? String(initialSubjectId) : ""
  );
  const [query, setQuery] = useState("");

  const [newSubjectId, setNewSubjectId] = useState(
    initialSubjectId ? String(initialSubjectId) : ""
  );
  const [newName, setNewName] = useState("");
  const [editing, setEditing] = useState<{
    id: number;
    subjectId: string;
    name: string;
  } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<TopicRow | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    try {
      const [subjectList, topicList] = await Promise.all([
        apiRequest<SubjectOption[]>("/api/subjects"),
        apiRequest<TopicRow[]>(
          filterSubjectId ? `/api/topics?subjectId=${filterSubjectId}` : "/api/topics"
        ),
      ]);
      setSubjects(subjectList);
      setTopics(topicList);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load topics.");
    }
  }, [filterSubjectId]);

  useEffect(() => {
    const t = setTimeout(() => void load(), 0);
    return () => clearTimeout(t);
  }, [load]);

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!newSubjectId || !newName.trim()) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await apiJson("/api/topics", "POST", {
        subjectId: Number(newSubjectId),
        name: newName.trim(),
      });
      setNewName("");
      setNotice("Topic created.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create topic.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveEdit() {
    if (!editing || !editing.name.trim() || !editing.subjectId) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await apiJson(`/api/topics/${editing.id}`, "PATCH", {
        subjectId: Number(editing.subjectId),
        name: editing.name.trim(),
      });
      setEditing(null);
      setNotice("Topic updated.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update topic.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setDeleteTarget(null);
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await apiJson(`/api/topics/${target.id}`, "DELETE");
      setNotice(`Deleted "${target.name}".`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete topic.");
    } finally {
      setBusy(false);
    }
  }

  const filtered = (topics ?? []).filter((t) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      t.name.toLowerCase().includes(q) ||
      t.subject.name.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[28px] font-extrabold leading-tight tracking-tight text-[#012B72]">
          Topics
        </h1>
        <p className="mt-1 text-sm text-[#64748B]">
          Manage chapters and subtopics linked to each subject.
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

      {/* Create form */}
      <form
        onSubmit={handleCreate}
        className="grid gap-3 rounded-2xl border border-[#E3EAF4] bg-white p-5 shadow-[0_1px_2px_rgba(1,43,114,0.03)] sm:grid-cols-[200px_1fr_auto] sm:items-end"
      >
        <label className="block space-y-1.5 text-sm font-medium text-[#334155]">
          Subject
          <select
            value={newSubjectId}
            onChange={(e) => setNewSubjectId(e.target.value)}
            required
            className="w-full rounded-xl border border-[#DCE5F2] bg-white px-3 py-2.5 text-sm font-normal text-[#012B72] outline-none focus:border-[#0262D9]"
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
          New topic name
          <input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            maxLength={120}
            required
            placeholder="e.g. Parts of Speech, Tense, Preposition"
            className="w-full rounded-xl border border-[#DCE5F2] bg-white px-3.5 py-2.5 text-sm font-normal text-[#012B72] outline-none focus:border-[#0262D9]"
          />
        </label>

        <button
          type="submit"
          disabled={busy || !newSubjectId || !newName.trim()}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0262D9] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0152B8] disabled:opacity-50"
        >
          <PlusIcon className="h-4 w-4" />
          Add topic
        </button>
      </form>

      {/* Topic list */}
      <section className="rounded-2xl border border-[#E3EAF4] bg-white p-5 shadow-[0_1px_2px_rgba(1,43,114,0.03)] sm:p-6">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-base font-bold text-[#012B72]">
            All topics ({filtered.length})
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter by subject"
              value={filterSubjectId}
              onChange={(e) => setFilterSubjectId(e.target.value)}
              className="rounded-xl border border-[#DCE5F2] bg-white px-3 py-2 text-xs font-medium text-[#012B72] outline-none focus:border-[#0262D9]"
            >
              <option value="">All subjects</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <div className="relative flex-1 sm:w-56">
              <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search topics..."
                className="w-full rounded-xl border border-[#DCE5F2] bg-white py-2 pl-9 pr-3 text-xs text-[#012B72] outline-none focus:border-[#0262D9]"
              />
            </div>
          </div>
        </div>

        {topics === null ? (
          <div className="h-44 animate-pulse rounded-xl bg-[#F4F7FC]" />
        ) : filtered.length === 0 ? (
          <p className="rounded-xl bg-[#F4F7FC] py-10 text-center text-sm text-[#64748B]">
            No topics found.
          </p>
        ) : (
          <div className="space-y-2.5">
            {filtered.map((topic) => {
              const isEditing = editing?.id === topic.id;
              return (
                <div
                  key={topic.id}
                  className="flex flex-col gap-3 rounded-xl bg-[#F4F7FC] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  {isEditing ? (
                    <div className="flex flex-1 flex-wrap items-center gap-2">
                      <select
                        value={editing.subjectId}
                        onChange={(e) => setEditing({ ...editing, subjectId: e.target.value })}
                        className="rounded-lg border border-[#DCE5F2] bg-white px-2.5 py-1.5 text-xs text-[#012B72]"
                      >
                        {subjects.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                      <input
                        value={editing.name}
                        onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                        className="min-w-[180px] flex-1 rounded-lg border border-[#0262D9] bg-white px-3 py-1.5 text-sm text-[#012B72] outline-none"
                      />
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleSaveEdit()}
                        className="rounded-lg bg-[#0262D9] px-3 py-1.5 text-xs font-semibold text-white"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditing(null)}
                        className="rounded-lg border border-[#DCE5F2] bg-white px-3 py-1.5 text-xs text-[#475569]"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-[#012B72]">{topic.name}</p>
                        <p className="mt-0.5 text-xs text-[#64748B]">
                          {topic.subject.name} ·{" "}
                          <Link
                            href={`/dashboard/mcqs?topicId=${topic.id}`}
                            className="hover:text-[#0262D9] hover:underline"
                          >
                            {topic._count.mcqs} MCQ{topic._count.mcqs === 1 ? "" : "s"}
                          </Link>
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setEditing({
                              id: topic.id,
                              subjectId: String(topic.subjectId),
                              name: topic.name,
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-[#DCE5F2] bg-white px-3 py-1.5 text-xs font-semibold text-[#334155] hover:bg-[#EEF4FC] hover:text-[#0262D9]"
                        >
                          <PencilIcon className="h-3.5 w-3.5" />
                          Edit
                        </button>
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(topic)}
                            disabled={busy}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#F5C6C6] bg-white px-3 py-1.5 text-xs font-semibold text-[#B42318] hover:bg-[#FDECEC] disabled:opacity-50"
                          >
                            <TrashIcon className="h-3.5 w-3.5" />
                            Delete
                          </button>
                        )}
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {deleteTarget && (
        <Modal
          title={`Delete "${deleteTarget.name}"?`}
          confirmLabel="Delete"
          onClose={() => setDeleteTarget(null)}
          onConfirm={() => void handleDelete()}
        >
          Deleting is only allowed if no MCQs reference this topic.
        </Modal>
      )}
    </div>
  );
}

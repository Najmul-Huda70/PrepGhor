"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import Modal from "@/components/ui/Modal";
import { apiJson, apiRequest } from "./api";
import { PencilIcon, PlusIcon, SearchIcon, TrashIcon } from "./Icons";

type SubjectRow = {
  id: number;
  name: string;
  _count: { topics: number; books: number };
};

export default function SubjectsManager({ isAdmin }: { isAdmin: boolean }) {
  const [items, setItems] = useState<SubjectRow[] | null>(null);
  const [query, setQuery] = useState("");
  const [newName, setNewName] = useState("");
  const [editing, setEditing] = useState<{ id: number; name: string } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SubjectRow | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    try {
      const data = await apiRequest<SubjectRow[]>("/api/subjects");
      setItems(data);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load subjects.");
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => void load(), 0);
    return () => clearTimeout(t);
  }, [load]);

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!newName.trim()) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await apiJson("/api/subjects", "POST", { name: newName.trim() });
      setNewName("");
      setNotice("Subject created.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create subject.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveEdit() {
    if (!editing || !editing.name.trim()) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await apiJson(`/api/subjects/${editing.id}`, "PATCH", { name: editing.name.trim() });
      setEditing(null);
      setNotice("Subject updated.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update subject.");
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
      await apiJson(`/api/subjects/${target.id}`, "DELETE");
      setNotice(`Deleted "${target.name}".`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete subject.");
    } finally {
      setBusy(false);
    }
  }

  const filtered = (items ?? []).filter((s) =>
    s.name.toLowerCase().includes(query.trim().toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[28px] font-extrabold leading-tight tracking-tight text-[#012B72]">
          Subjects
        </h1>
        <p className="mt-1 text-sm text-[#64748B]">
          Organize books and topics under top-level subjects.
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
        className="flex flex-col gap-3 rounded-2xl border border-[#E3EAF4] bg-white p-5 shadow-[0_1px_2px_rgba(1,43,114,0.03)] sm:flex-row sm:items-end"
      >
        <label className="block flex-1 space-y-1.5 text-sm font-medium text-[#334155]">
          New subject name
          <input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            maxLength={120}
            required
            placeholder="e.g. English, General Knowledge, Bangla"
            className="w-full rounded-xl border border-[#DCE5F2] bg-white px-3.5 py-2.5 text-sm font-normal text-[#012B72] outline-none transition focus:border-[#0262D9] focus:ring-2 focus:ring-[#0262D9]/15"
          />
        </label>
        <button
          type="submit"
          disabled={busy || !newName.trim()}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#0262D9] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0152B8] disabled:opacity-50"
        >
          <PlusIcon className="h-4 w-4" />
          Add subject
        </button>
      </form>

      {/* List card */}
      <section className="rounded-2xl border border-[#E3EAF4] bg-white p-5 shadow-[0_1px_2px_rgba(1,43,114,0.03)] sm:p-6">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-base font-bold text-[#012B72]">
            All subjects ({items?.length ?? 0})
          </h2>
          <div className="relative w-full sm:w-64">
            <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search subjects..."
              className="w-full rounded-xl border border-[#DCE5F2] bg-white py-2 pl-9 pr-3 text-sm text-[#012B72] outline-none focus:border-[#0262D9]"
            />
          </div>
        </div>

        {items === null ? (
          <div className="h-40 animate-pulse rounded-xl bg-[#F4F7FC]" />
        ) : filtered.length === 0 ? (
          <p className="rounded-xl bg-[#F4F7FC] py-10 text-center text-sm text-[#64748B]">
            {query ? "No subjects match your search." : "No subjects created yet."}
          </p>
        ) : (
          <div className="space-y-2.5">
            {filtered.map((subject) => {
              const isEditing = editing?.id === subject.id;
              return (
                <div
                  key={subject.id}
                  className="flex flex-col gap-3 rounded-xl bg-[#F4F7FC] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  {isEditing ? (
                    <div className="flex flex-1 flex-wrap items-center gap-2">
                      <input
                        value={editing.name}
                        onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                        className="min-w-[180px] flex-1 rounded-lg border border-[#0262D9] bg-white px-3 py-1.5 text-sm text-[#012B72] outline-none"
                      />
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleSaveEdit()}
                        className="rounded-lg bg-[#0262D9] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0152B8]"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditing(null)}
                        className="rounded-lg border border-[#DCE5F2] bg-white px-3 py-1.5 text-xs font-medium text-[#475569]"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-[#012B72]">
                          {subject.name}
                        </p>
                        <p className="mt-0.5 text-xs text-[#64748B]">
                          <Link
                            href={`/dashboard/topics?subjectId=${subject.id}`}
                            className="hover:text-[#0262D9] hover:underline"
                          >
                            {subject._count.topics} topic{subject._count.topics === 1 ? "" : "s"}
                          </Link>
                          {" · "}
                          {subject._count.books} book{subject._count.books === 1 ? "" : "s"}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setEditing({ id: subject.id, name: subject.name })}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#DCE5F2] bg-white px-3 py-1.5 text-xs font-semibold text-[#334155] hover:bg-[#EEF4FC] hover:text-[#0262D9]"
                        >
                          <PencilIcon className="h-3.5 w-3.5" />
                          Edit
                        </button>
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(subject)}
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
          Deleting is only allowed if no topics or books still reference this subject.
        </Modal>
      )}
    </div>
  );
}

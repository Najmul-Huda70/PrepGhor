"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Modal from "@/components/ui/Modal";
import { apiJson, apiRequest } from "./api";
import { PencilIcon, PlusIcon, SearchIcon, TrashIcon } from "./Icons";

type ExamTagRow = {
  id: number;
  name: string;
  year: number | null;
  _count: { mcqTags: number };
};

export default function ExamTagsManager({ isAdmin }: { isAdmin: boolean }) {
  const [tags, setTags] = useState<ExamTagRow[] | null>(null);
  const [query, setQuery] = useState("");
  const [name, setName] = useState("");
  const [year, setYear] = useState("");
  const [editing, setEditing] = useState<{ id: number; name: string; year: string } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ExamTagRow | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    try {
      const list = await apiRequest<ExamTagRow[]>("/api/exam-tags");
      setTags(list);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load exam tags.");
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => void load(), 0);
    return () => clearTimeout(t);
  }, [load]);

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim()) return;
    const parsedYear = year.trim() ? Number(year.trim()) : null;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await apiJson("/api/exam-tags", "POST", {
        name: name.trim(),
        year: parsedYear,
      });
      setName("");
      setYear("");
      setNotice("Exam tag created.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create exam tag.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveEdit() {
    if (!editing || !editing.name.trim()) return;
    const parsedYear = editing.year.trim() ? Number(editing.year.trim()) : null;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await apiJson(`/api/exam-tags/${editing.id}`, "PATCH", {
        name: editing.name.trim(),
        year: parsedYear,
      });
      setEditing(null);
      setNotice("Exam tag updated.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update exam tag.");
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
      await apiJson(`/api/exam-tags/${target.id}`, "DELETE");
      setNotice(`Deleted "${target.name}".`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete exam tag.");
    } finally {
      setBusy(false);
    }
  }

  const filtered = (tags ?? []).filter((t) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return `${t.name} ${t.year ?? ""}`.toLowerCase().includes(q);
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[28px] font-extrabold leading-tight tracking-tight text-[#012B72]">
          Exam tags
        </h1>
        <p className="mt-1 text-sm text-[#64748B]">
          Create and manage exam names and years shown on MCQs.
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
        className="grid gap-3 rounded-2xl border border-[#E3EAF4] bg-white p-5 shadow-[0_1px_2px_rgba(1,43,114,0.03)] sm:grid-cols-[1fr_140px_auto] sm:items-end"
      >
        <label className="block space-y-1.5 text-sm font-medium text-[#334155]">
          Exam or place name
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            maxLength={100}
            placeholder="e.g. DU Ka, BCS, Bangladesh Bank AD"
            className="w-full rounded-xl border border-[#DCE5F2] bg-white px-3.5 py-2.5 text-sm font-normal text-[#012B72] outline-none focus:border-[#0262D9]"
          />
        </label>

        <label className="block space-y-1.5 text-sm font-medium text-[#334155]">
          Year (optional)
          <input
            type="number"
            min={1950}
            max={2100}
            value={year}
            onChange={(e) => setYear(e.target.value)}
            placeholder="2024"
            className="w-full rounded-xl border border-[#DCE5F2] bg-white px-3.5 py-2.5 text-sm font-normal text-[#012B72] outline-none focus:border-[#0262D9]"
          />
        </label>

        <button
          type="submit"
          disabled={busy || !name.trim()}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0262D9] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0152B8] disabled:opacity-50"
        >
          <PlusIcon className="h-4 w-4" />
          Add tag
        </button>
      </form>

      {/* List */}
      <section className="rounded-2xl border border-[#E3EAF4] bg-white p-5 shadow-[0_1px_2px_rgba(1,43,114,0.03)] sm:p-6">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-base font-bold text-[#012B72]">
            All exam tags ({filtered.length})
          </h2>
          <div className="relative w-full sm:w-64">
            <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search exam tags..."
              className="w-full rounded-xl border border-[#DCE5F2] bg-white py-2 pl-9 pr-3 text-xs text-[#012B72] outline-none focus:border-[#0262D9]"
            />
          </div>
        </div>

        {tags === null ? (
          <div className="h-40 animate-pulse rounded-xl bg-[#F4F7FC]" />
        ) : filtered.length === 0 ? (
          <p className="rounded-xl bg-[#F4F7FC] py-10 text-center text-sm text-[#64748B]">
            No exam tags found.
          </p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((tag) => {
              const isEditing = editing?.id === tag.id;
              return (
                <div
                  key={tag.id}
                  className="flex flex-col justify-between gap-3 rounded-xl bg-[#F4F7FC] p-4"
                >
                  {isEditing ? (
                    <div className="space-y-2">
                      <input
                        value={editing.name}
                        onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                        className="w-full rounded-lg border border-[#0262D9] bg-white px-2.5 py-1.5 text-sm text-[#012B72]"
                      />
                      <input
                        type="number"
                        min={1950}
                        max={2100}
                        value={editing.year}
                        onChange={(e) => setEditing({ ...editing, year: e.target.value })}
                        placeholder="Year"
                        className="w-full rounded-lg border border-[#DCE5F2] bg-white px-2.5 py-1.5 text-sm text-[#012B72]"
                      />
                      <div className="flex gap-2">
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
                    </div>
                  ) : (
                    <>
                      <div>
                        <span className="inline-flex rounded-full bg-[#EEF4FC] px-3 py-1 text-xs font-bold text-[#0262D9]">
                          {tag.name}
                          {tag.year ? ` · ${tag.year}` : ""}
                        </span>
                        <p className="mt-2 text-xs text-[#64748B]">
                          Used in {tag._count.mcqTags} MCQ{tag._count.mcqTags === 1 ? "" : "s"}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setEditing({
                              id: tag.id,
                              name: tag.name,
                              year: tag.year ? String(tag.year) : "",
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-[#DCE5F2] bg-white px-2.5 py-1 text-xs font-semibold text-[#334155] hover:text-[#0262D9]"
                        >
                          <PencilIcon className="h-3 w-3" />
                          Edit
                        </button>
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(tag)}
                            disabled={busy}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#F5C6C6] bg-white px-2.5 py-1 text-xs font-semibold text-[#B42318] hover:bg-[#FDECEC]"
                          >
                            <TrashIcon className="h-3 w-3" />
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
          This removes the exam tag and detaches it from any tagged MCQs.
        </Modal>
      )}
    </div>
  );
}

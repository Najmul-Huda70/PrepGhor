"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Modal from "@/components/ui/Modal";
import { apiJson, apiRequest } from "./api";
import { PlusIcon, SearchIcon, TrashIcon } from "./Icons";

type UserRole = "USER" | "MODERATOR" | "ADMIN";
type UserRow = {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  role: UserRole;
  createdAt: string;
  _count: {
    createdPages: number;
    reviewedMcqs: number;
    sessions: number;
  };
};

const roleBadge = (role: UserRole) => {
  if (role === "ADMIN") return "bg-[#F3EEFF] text-[#6D3FE0]";
  if (role === "MODERATOR") return "bg-[#EEF4FC] text-[#0262D9]";
  return "bg-[#F1F5F9] text-[#475569]";
};

export default function UsersManager({ currentUserId }: { currentUserId: string }) {
  const [users, setUsers] = useState<UserRow[] | null>(null);
  const [roleFilter, setRoleFilter] = useState("");
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<UserRole>("MODERATOR");
  const [emailVerified, setEmailVerified] = useState(true);

  const [deleteTarget, setDeleteTarget] = useState<UserRow | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(query), 250);
    return () => clearTimeout(t);
  }, [query]);

  const load = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (roleFilter) params.set("role", roleFilter);
      if (debouncedQuery.trim()) params.set("q", debouncedQuery.trim());
      const qs = params.toString();
      const list = await apiRequest<UserRow[]>(qs ? `/api/users?${qs}` : "/api/users");
      setUsers(list);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load users.");
    }
  }, [roleFilter, debouncedQuery]);

  useEffect(() => {
    const t = setTimeout(() => void load(), 0);
    return () => clearTimeout(t);
  }, [load]);

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim() || !email.trim()) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await apiJson("/api/users", "POST", {
        name: name.trim(),
        email: email.trim(),
        role,
        emailVerified,
      });
      setName("");
      setEmail("");
      setNotice("User record created. They can sign in with Google OAuth using this email.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create user.");
    } finally {
      setBusy(false);
    }
  }

  async function updateUserRole(userId: string, nextRole: UserRole) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await apiJson(`/api/users/${userId}`, "PATCH", { role: nextRole });
      setNotice("User role updated.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update role.");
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
      await apiJson(`/api/users/${target.id}`, "DELETE");
      setNotice(`Removed user "${target.email}".`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete user.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[28px] font-extrabold leading-tight tracking-tight text-[#012B72]">
          Users
        </h1>
        <p className="mt-1 text-sm text-[#64748B]">
          Pre-approve accounts and manage ADMIN, MODERATOR, and USER roles.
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

      {/* Add user form */}
      <form
        onSubmit={handleCreate}
        className="space-y-4 rounded-2xl border border-[#E3EAF4] bg-white p-5 shadow-[0_1px_2px_rgba(1,43,114,0.03)]"
      >
        <h2 className="text-sm font-bold text-[#012B72]">Pre-approve new account</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_160px_auto] lg:items-end">
          <label className="block space-y-1 text-xs font-semibold text-[#334155]">
            Full name
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              placeholder="e.g. Rahim Uddin"
              className="w-full rounded-xl border border-[#DCE5F2] bg-white px-3.5 py-2.5 text-sm font-normal text-[#012B72] outline-none focus:border-[#0262D9]"
            />
          </label>

          <label className="block space-y-1 text-xs font-semibold text-[#334155]">
            Email
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              placeholder="user@example.com"
              className="w-full rounded-xl border border-[#DCE5F2] bg-white px-3.5 py-2.5 text-sm font-normal text-[#012B72] outline-none focus:border-[#0262D9]"
            />
          </label>

          <label className="block space-y-1 text-xs font-semibold text-[#334155]">
            Role
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as UserRole)}
              className="w-full rounded-xl border border-[#DCE5F2] bg-white px-3 py-2.5 text-sm font-normal text-[#012B72] outline-none focus:border-[#0262D9]"
            >
              <option value="USER">USER</option>
              <option value="MODERATOR">MODERATOR</option>
              <option value="ADMIN">ADMIN</option>
            </select>
          </label>

          <button
            type="submit"
            disabled={busy}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0262D9] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0152B8] disabled:opacity-50"
          >
            <PlusIcon className="h-4 w-4" />
            Add user
          </button>
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[#475569]">
          <input
            type="checkbox"
            checked={emailVerified}
            onChange={(e) => setEmailVerified(e.target.checked)}
            className="rounded accent-[#0262D9]"
          />
          Mark email as verified
        </label>
      </form>

      {/* Users list */}
      <section className="rounded-2xl border border-[#E3EAF4] bg-white p-5 shadow-[0_1px_2px_rgba(1,43,114,0.03)] sm:p-6">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-base font-bold text-[#012B72]">
            Accounts ({users?.length ?? 0})
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter by role"
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="rounded-xl border border-[#DCE5F2] bg-white px-3 py-2 text-xs font-medium text-[#012B72] outline-none focus:border-[#0262D9]"
            >
              <option value="">All roles</option>
              <option value="ADMIN">ADMIN</option>
              <option value="MODERATOR">MODERATOR</option>
              <option value="USER">USER</option>
            </select>
            <div className="relative flex-1 sm:w-56">
              <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search name or email..."
                className="w-full rounded-xl border border-[#DCE5F2] bg-white py-2 pl-9 pr-3 text-xs text-[#012B72] outline-none focus:border-[#0262D9]"
              />
            </div>
          </div>
        </div>

        {users === null ? (
          <div className="h-44 animate-pulse rounded-xl bg-[#F4F7FC]" />
        ) : users.length === 0 ? (
          <p className="rounded-xl bg-[#F4F7FC] py-10 text-center text-sm text-[#64748B]">
            No users found.
          </p>
        ) : (
          <div className="space-y-2.5">
            {users.map((user) => {
              const isSelf = user.id === currentUserId;
              return (
                <div
                  key={user.id}
                  className="flex flex-col gap-3 rounded-xl bg-[#F4F7FC] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#EEF4FC] text-sm font-bold text-[#0262D9]">
                      {(user.name || user.email).slice(0, 1).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-sm font-bold text-[#012B72]">
                          {user.name}
                          {isSelf && (
                            <span className="ml-1.5 text-xs font-normal text-[#64748B]">
                              (you)
                            </span>
                          )}
                        </p>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${roleBadge(
                            user.role
                          )}`}
                        >
                          {user.role}
                        </span>
                      </div>
                      <p className="truncate text-xs text-[#64748B]">
                        {user.email} · {user._count.reviewedMcqs} reviewed MCQs ·{" "}
                        {user._count.sessions} session{user._count.sessions === 1 ? "" : "s"}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <select
                      aria-label={`Role for ${user.email}`}
                      value={user.role}
                      disabled={busy || isSelf}
                      onChange={(e) => void updateUserRole(user.id, e.target.value as UserRole)}
                      className="rounded-lg border border-[#DCE5F2] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#012B72] disabled:opacity-50"
                    >
                      <option value="USER">USER</option>
                      <option value="MODERATOR">MODERATOR</option>
                      <option value="ADMIN">ADMIN</option>
                    </select>
                    <button
                      type="button"
                      disabled={busy || isSelf}
                      onClick={() => setDeleteTarget(user)}
                      aria-label={`Delete ${user.email}`}
                      className="rounded-lg border border-[#F5C6C6] bg-white p-1.5 text-[#B42318] transition hover:bg-[#FDECEC] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <TrashIcon className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {deleteTarget && (
        <Modal
          title={`Delete "${deleteTarget.email}"?`}
          confirmLabel="Delete user"
          onClose={() => setDeleteTarget(null)}
          onConfirm={() => void handleDelete()}
        >
          This permanently deletes the account and terminates its active sessions.
        </Modal>
      )}
    </div>
  );
}

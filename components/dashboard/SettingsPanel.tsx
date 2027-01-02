"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signOut } from "@/lib/auth-client";
import { apiRequest } from "./api";
import { BookIcon, DatabaseIcon, LogOutIcon, UsersIcon } from "./Icons";

type StorageInfo = { used: number; limit: number };

export default function SettingsPanel({
  user,
}: {
  user: { name: string; email: string; role: string };
}) {
  const router = useRouter();
  const [storage, setStorage] = useState<StorageInfo | null>(null);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    let active = true;
    apiRequest<StorageInfo>("/api/storage")
      .then((info) => {
        if (active) setStorage(info);
      })
      .catch(() => {
        // Non-blocking
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await signOut();
      router.replace("/login");
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  }

  const pct = storage && storage.limit > 0 ? Math.round((storage.used / storage.limit) * 100) : 0;

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="text-[28px] font-extrabold leading-tight tracking-tight text-[#012B72]">
          Settings
        </h1>
        <p className="mt-1 text-sm text-[#64748B]">
          Account details, storage quotas, and system configuration overview.
        </p>
      </div>

      {/* Account */}
      <section className="rounded-2xl border border-[#E3EAF4] bg-white p-6 shadow-[0_1px_2px_rgba(1,43,114,0.03)]">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#EEF4FC] text-lg font-bold text-[#0262D9]">
              {(user.name || user.email).slice(0, 1).toUpperCase()}
            </div>
            <div>
              <h2 className="text-base font-bold text-[#012B72]">{user.name}</h2>
              <p className="text-sm text-[#64748B]">{user.email}</p>
              <span className="mt-1 inline-flex rounded-full bg-[#EEF4FC] px-2.5 py-0.5 text-xs font-semibold text-[#0262D9]">
                {user.role}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void handleSignOut()}
            disabled={signingOut}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#DCE5F2] bg-white px-4 py-2.5 text-sm font-semibold text-[#334155] transition hover:bg-[#F5F8FC] disabled:opacity-50"
          >
            <LogOutIcon className="h-4 w-4" />
            {signingOut ? "Signing out..." : "Sign out"}
          </button>
        </div>
      </section>

      {/* Storage quota */}
      <section className="rounded-2xl border border-[#E3EAF4] bg-white p-6 shadow-[0_1px_2px_rgba(1,43,114,0.03)]">
        <div className="flex items-center gap-2">
          <DatabaseIcon className="h-5 w-5 text-[#6D3FE0]" />
          <h2 className="text-base font-bold text-[#012B72]">PDF Storage Quota (Backblaze B2)</h2>
        </div>
        <p className="mt-2 text-sm text-[#64748B]">
          Maximum 5 concurrent PDFs are stored (counting active uploads and previous PDFs waiting for cleanup). Clean up fully published books to free slots.
        </p>

        <div className="mt-4">
          <div className="mb-1.5 flex items-center justify-between text-xs font-semibold text-[#1E293B]">
            <span>
              {storage ? `${storage.used} of ${storage.limit} slots used` : "Loading..."}
            </span>
            <span>{pct}%</span>
          </div>
          <div className="h-3 overflow-hidden rounded-full bg-[#EEF2F8]">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                pct >= 100 ? "bg-[#C62828]" : pct >= 80 ? "bg-[#F5820A]" : "bg-[#6D3FE0]"
              }`}
              style={{ width: `${Math.min(100, pct)}%` }}
            />
          </div>
        </div>
      </section>

      {/* Operational rules */}
      <section className="rounded-2xl border border-[#E3EAF4] bg-white p-6 shadow-[0_1px_2px_rgba(1,43,114,0.03)]">
        <h2 className="text-base font-bold text-[#012B72]">Pipeline &amp; security policy</h2>
        <dl className="mt-4 grid gap-4 sm:grid-cols-2">
          {[
            ["Max PDF upload size", "500 MB (10 MB multipart chunks)"],
            ["Public self-signup", "Disabled (ADMIN pre-approval required)"],
            ["MCQ editing rule", "Resets reviewStatus to PENDING & unpublishes"],
            ["Publishing scope", "Per book (all APPROVED MCQs at once)"],
            ["PDF replacement", "Blocked once a book contains MCQs"],
            ["Worker poll interval", "Every 5 seconds (python-worker/main.py)"],
          ].map(([label, value]) => (
            <div key={label} className="rounded-xl bg-[#F4F7FC] px-4 py-3">
              <dt className="text-xs font-medium text-[#64748B]">{label}</dt>
              <dd className="mt-0.5 text-sm font-semibold text-[#012B72]">{value}</dd>
            </div>
          ))}
        </dl>

        <div className="mt-5 flex flex-wrap gap-2">
          <Link
            href="/dashboard/books"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE5F2] bg-white px-4 py-2 text-xs font-semibold text-[#0262D9] hover:bg-[#EEF4FC]"
          >
            <BookIcon className="h-3.5 w-3.5" />
            Manage books
          </Link>
          {user.role === "ADMIN" && (
            <Link
              href="/dashboard/users"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE5F2] bg-white px-4 py-2 text-xs font-semibold text-[#0262D9] hover:bg-[#EEF4FC]"
            >
              <UsersIcon className="h-3.5 w-3.5" />
              Manage users
            </Link>
          )}
        </div>
      </section>
    </div>
  );
}

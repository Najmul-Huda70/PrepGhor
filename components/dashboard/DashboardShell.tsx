"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { signOut } from "@/lib/auth-client";
import {
  BookIcon,
  CheckIcon,
  DatabaseIcon,
  GridIcon,
  LogOutIcon,
  MenuIcon,
  PencilIcon,
  TagIcon,
  UsersIcon,
  XIcon,
} from "./Icons";

type NavItem = {
  label: string;
  href: string;
  icon: typeof GridIcon;
  adminOnly?: boolean;
  match: (pathname: string) => boolean;
};

const NAV_ITEMS: NavItem[] = [
  {
    label: "Overview",
    href: "/dashboard",
    icon: GridIcon,
    match: (p) => p === "/dashboard",
  },
  {
    label: "Books & uploads",
    href: "/dashboard/books",
    icon: BookIcon,
    match: (p) => p.startsWith("/dashboard/books") || p.startsWith("/dashboard/review"),
  },
  {
    label: "Subjects",
    href: "/dashboard/subjects",
    icon: DatabaseIcon,
    match: (p) => p.startsWith("/dashboard/subjects"),
  },
  {
    label: "Topics",
    href: "/dashboard/topics",
    icon: TagIcon,
    match: (p) => p.startsWith("/dashboard/topics"),
  },
  {
    label: "MCQs",
    href: "/dashboard/mcqs",
    icon: CheckIcon,
    match: (p) => p.startsWith("/dashboard/mcqs"),
  },
  {
    label: "Exam tags",
    href: "/dashboard/exam-tags",
    icon: TagIcon,
    match: (p) => p.startsWith("/dashboard/exam-tags"),
  },
  {
    label: "Users",
    href: "/dashboard/users",
    icon: UsersIcon,
    adminOnly: true,
    match: (p) => p.startsWith("/dashboard/users"),
  },
  {
    label: "Settings",
    href: "/dashboard/settings",
    icon: PencilIcon,
    match: (p) => p.startsWith("/dashboard/settings"),
  },
];

type UserInfo = {
  name: string;
  email: string;
  role: string;
};

export default function DashboardShell({
  user,
  children,
}: {
  user: UserInfo;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const isAdmin = user.role === "ADMIN";
  const visibleItems = NAV_ITEMS.filter((item) => !item.adminOnly || isAdmin);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mobileOpen]);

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

  const sidebarContent = (
    <div className="flex h-full flex-col">
      <div className="flex h-20 items-center justify-between px-6">
        <Link
          href="/dashboard"
          onClick={() => setMobileOpen(false)}
          className="text-2xl font-extrabold tracking-tight text-[#012B72]"
        >
          prepGhor
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          aria-label="Close navigation menu"
          className="rounded-lg p-1.5 text-[#5C6B82] hover:bg-[#F1F5FA] lg:hidden"
        >
          <XIcon className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3.5 py-2" aria-label="Admin navigation">
        {visibleItems.map((item) => {
          const Icon = item.icon;
          const active = item.match(pathname);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              aria-current={active ? "page" : undefined}
              className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                active
                  ? "bg-[#EFF4FB] font-semibold text-[#012B72]"
                  : "text-[#334155] hover:bg-[#F5F8FC] hover:text-[#012B72]"
              }`}
            >
              <Icon
                className={`h-[18px] w-[18px] shrink-0 ${
                  active ? "text-[#012B72]" : "text-[#475569]"
                }`}
              />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-[#E6ECF5] p-4">
        <div className="mb-3 flex items-center gap-3 px-1">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#EEF4FF] text-sm font-bold text-[#0262D9]">
            {(user.name || user.email).slice(0, 1).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-[#012B72]">
              {user.name || "Staff User"}
            </p>
            <p className="truncate text-xs text-[#64748B]">{user.role}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleSignOut}
          disabled={signingOut}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#E3EAF4] bg-white px-3 py-2 text-sm font-medium text-[#475569] transition hover:bg-[#F5F8FC] hover:text-[#012B72] disabled:opacity-50"
        >
          <LogOutIcon className="h-4 w-4" />
          {signingOut ? "Signing out..." : "Sign out"}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F5F8FC] text-[#012B72]">
      {/* Desktop persistent sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[236px] border-r border-[#E3EAF4] bg-white lg:block">
        {sidebarContent}
      </aside>

      {/* Mobile topbar */}
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-[#E3EAF4] bg-white/95 px-4 backdrop-blur lg:hidden">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation menu"
            className="rounded-lg border border-[#E3EAF4] p-2 text-[#012B72] hover:bg-[#F5F8FC]"
          >
            <MenuIcon className="h-5 w-5" />
          </button>
          <Link href="/dashboard" className="text-xl font-extrabold tracking-tight text-[#012B72]">
            prepGhor
          </Link>
        </div>
        <span className="rounded-full bg-[#EEF4FF] px-2.5 py-1 text-xs font-semibold text-[#0262D9]">
          {user.role}
        </span>
      </header>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation menu">
          <button
            type="button"
            aria-label="Close menu backdrop"
            onClick={() => setMobileOpen(false)}
            className="absolute inset-0 bg-[#012B72]/35 backdrop-blur-[1px]"
          />
          <aside className="relative h-full w-[264px] max-w-[82vw] bg-white shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main content area */}
      <div className="min-h-screen lg:pl-[236px]">
        <main className="mx-auto w-full max-w-[1280px] px-4 py-6 sm:px-6 lg:px-10 lg:py-9">
          {children}
        </main>
      </div>
    </div>
  );
}

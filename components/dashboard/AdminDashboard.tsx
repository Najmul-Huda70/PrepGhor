"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import BookProgressCard from "./BookProgressCard";
import UploadBookModal from "./UploadBookModal";
import { apiRequest } from "./api";
import {
  BookIcon,
  CheckIcon,
  DatabaseIcon,
  PencilIcon,
  SparkleIcon,
  UploadIcon,
  XIcon,
} from "./Icons";
import type { getDashboard } from "@/lib/services/pipeline.service";

type DashboardData = Awaited<ReturnType<typeof getDashboard>>;

export default function AdminDashboard({ isAdmin: _isAdmin }: { isAdmin: boolean }) {
  void _isAdmin;
  const router = useRouter();
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [uploadOpen, setUploadOpen] = useState(false);

  const load = useCallback(async () => {
    try {
      const next = await apiRequest<DashboardData>("/api/admin/dashboard");
      setData(next);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load the dashboard.");
    }
  }, []);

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

  const topPendingBook = data?.books.find((b) => b.pendingReview > 0);
  const topSuspiciousBook = data?.books.find((b) => b.suspicious > 0);
  const topApprovedBook = data?.books.find((b) => b.approvedUnpublished > 0);
  const topFailedBook = data?.books.find((b) => b.processing === "FAILED");

  const attentionItems = data
    ? [
        topPendingBook
          ? {
              key: "pending",
              href: `/dashboard/review/${topPendingBook.id}?status=PENDING`,
              icon: PencilIcon,
              iconClass: "text-[#0262D9]",
              text: `${topPendingBook.pendingReview} question${topPendingBook.pendingReview === 1 ? "" : "s"} waiting in ${topPendingBook.title}`,
            }
          : null,
        data.suspiciousMcqs > 0
          ? {
              key: "suspicious",
              href: topSuspiciousBook
                ? `/dashboard/review/${topSuspiciousBook.id}?aiCheckStatus=SUSPICIOUS`
                : "/dashboard/mcqs?aiCheckStatus=SUSPICIOUS",
              icon: SparkleIcon,
              iconClass: "text-[#6D3FE0]",
              text: `${data.suspiciousMcqs} question${data.suspiciousMcqs === 1 ? "" : "s"} flagged suspicious by AI`,
            }
          : null,
        data.approvedUnpublishedMcqs > 0
          ? {
              key: "approved",
              href: topApprovedBook
                ? `/dashboard/books/${topApprovedBook.id}`
                : "/dashboard/mcqs?reviewStatus=APPROVED&published=false",
              icon: UploadIcon,
              iconClass: "text-[#E07A00]",
              text: `${data.approvedUnpublishedMcqs} approved question${data.approvedUnpublishedMcqs === 1 ? "" : "s"} not yet published`,
            }
          : null,
        data.failedPdfs > 0
          ? {
              key: "failed",
              href: topFailedBook ? `/dashboard/books/${topFailedBook.id}` : "/dashboard/books",
              icon: XIcon,
              iconClass: "text-[#C62828]",
              text: `${data.failedPdfs} PDF${data.failedPdfs === 1 ? "" : "s"} failed to process`,
            }
          : null,
      ].filter((item): item is NonNullable<typeof item> => item !== null)
    : [];

  return (
    <div className="space-y-7">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-[28px] font-extrabold leading-tight tracking-tight text-[#012B72]">
            Admin overview
          </h1>
          <p className="mt-1 text-sm text-[#64748B]">What needs your attention today</p>
        </div>
        <button
          type="button"
          onClick={() => setUploadOpen(true)}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-[#0262D9] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0152B8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0262D9]"
        >
          <UploadIcon className="h-4 w-4" />
          Upload book
        </button>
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

      {/* Loading skeleton */}
      {!data ? (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-[144px] animate-pulse rounded-2xl bg-[#E6EDF7]" />
            ))}
          </div>
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="h-[270px] animate-pulse rounded-2xl bg-white" />
            <div className="h-[270px] animate-pulse rounded-2xl bg-white" />
          </div>
        </div>
      ) : (
        <>
          {/* 4 Gradient KPI Cards */}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Link
              href="/dashboard/books"
              className="flex flex-col items-center justify-center rounded-2xl bg-gradient-to-br from-[#0267D9] via-[#0782EC] to-[#08B2FA] px-5 py-7 text-center text-white shadow-[0_8px_20px_rgba(2,98,217,0.18)] transition hover:-translate-y-0.5"
            >
              <BookIcon className="h-6 w-6 opacity-95" />
              <p className="mt-3 text-3xl font-extrabold tracking-tight">
                {data.totalBooks.toLocaleString()}
              </p>
              <p className="mt-1.5 text-xs font-medium text-white/90">Total books</p>
            </Link>

            <Link
              href="/dashboard/books"
              className="flex flex-col items-center justify-center rounded-2xl bg-gradient-to-br from-[#6D48F0] via-[#8462F6] to-[#A67BFF] px-5 py-7 text-center text-white shadow-[0_8px_20px_rgba(109,72,240,0.18)] transition hover:-translate-y-0.5"
            >
              <DatabaseIcon className="h-6 w-6 opacity-95" />
              <p className="mt-3 text-3xl font-extrabold tracking-tight">
                {data.storage.used} / {data.storage.limit}
              </p>
              <p className="mt-1.5 text-xs font-medium text-white/90">PDF storage used</p>
            </Link>

            <Link
              href="/dashboard/mcqs?published=true"
              className="flex flex-col items-center justify-center rounded-2xl bg-gradient-to-br from-[#089167] via-[#12AE7D] to-[#2ED19F] px-5 py-7 text-center text-white shadow-[0_8px_20px_rgba(18,174,125,0.18)] transition hover:-translate-y-0.5"
            >
              <CheckIcon className="h-6 w-6 opacity-95" />
              <p className="mt-3 text-3xl font-extrabold tracking-tight">
                {data.publishedMcqs.toLocaleString()}
              </p>
              <p className="mt-1.5 text-xs font-medium text-white/90">Published MCQs</p>
            </Link>

            <Link
              href="/dashboard/mcqs?reviewStatus=PENDING"
              className="flex flex-col items-center justify-center rounded-2xl bg-gradient-to-br from-[#F47200] via-[#FF8A06] to-[#FFAE1A] px-5 py-7 text-center text-white shadow-[0_8px_20px_rgba(245,130,10,0.2)] transition hover:-translate-y-0.5"
            >
              <PencilIcon className="h-6 w-6 opacity-95" />
              <p className="mt-3 text-3xl font-extrabold tracking-tight">
                {data.waitingForReview.toLocaleString()}
              </p>
              <p className="mt-1.5 text-xs font-medium text-white/90">Waiting for review</p>
            </Link>
          </div>

          {/* Middle 2-column section */}
          <div className="grid gap-5 lg:grid-cols-2">
            {/* Needs your attention */}
            <section className="rounded-2xl border border-[#E3EAF4] bg-white p-6 shadow-[0_1px_2px_rgba(1,43,114,0.03)]">
              <h2 className="text-base font-bold text-[#012B72]">Needs your attention</h2>
              <div className="mt-4 space-y-2.5">
                {attentionItems.length > 0 ? (
                  attentionItems.map((item) => {
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.key}
                        href={item.href}
                        className="flex items-center gap-3 rounded-xl bg-[#F4F7FC] px-4 py-3 text-sm font-medium text-[#1E293B] transition hover:bg-[#EBF2FB]"
                      >
                        <Icon className={`h-4 w-4 shrink-0 ${item.iconClass}`} />
                        <span className="truncate">{item.text}</span>
                      </Link>
                    );
                  })
                ) : (
                  <div className="rounded-xl bg-[#F4F7FC] px-4 py-8 text-center text-sm text-[#64748B]">
                    All caught up — nothing requires immediate action.
                  </div>
                )}
              </div>
            </section>

            {/* Book pipeline */}
            <section className="rounded-2xl border border-[#E3EAF4] bg-white p-6 shadow-[0_1px_2px_rgba(1,43,114,0.03)]">
              <h2 className="text-base font-bold text-[#012B72]">Book pipeline</h2>
              <div className="mt-5 space-y-5">
                {[
                  { label: "Pages read", value: data.pipeline.pagesRead, color: "bg-[#0262D9]" },
                  { label: "MCQs generated", value: data.pipeline.mcqsGenerated, color: "bg-[#6D3FE0]" },
                  { label: "Reviewed", value: data.pipeline.reviewed, color: "bg-[#F5820A]" },
                  { label: "Published", value: data.pipeline.published, color: "bg-[#138552]" },
                ].map((bar) => (
                  <div key={bar.label}>
                    <div className="mb-1.5 flex items-center justify-between text-xs font-semibold text-[#1E293B]">
                      <span>{bar.label}</span>
                      <span className="text-[#475569]">{bar.value}%</span>
                    </div>
                    <div className="h-2.5 overflow-hidden rounded-full bg-[#EEF2F8]">
                      <div
                        className={`h-full rounded-full ${bar.color} transition-all duration-500`}
                        style={{ width: `${bar.value}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Book progress cards */}
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#012B72]">Recent books</h2>
              <Link
                href="/dashboard/books"
                className="text-sm font-semibold text-[#0262D9] hover:underline"
              >
                View all books
              </Link>
            </div>

            {data.books.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#CBD7EA] bg-white p-10 text-center">
                <p className="text-sm font-medium text-[#334155]">No books uploaded yet.</p>
                <p className="mt-1 text-xs text-[#64748B]">
                  Upload your first PDF book to start extracting and reviewing MCQs.
                </p>
                <button
                  type="button"
                  onClick={() => setUploadOpen(true)}
                  className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#0262D9] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0152B8]"
                >
                  <UploadIcon className="h-4 w-4" />
                  Upload book
                </button>
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {data.books.slice(0, 6).map((book) => (
                  <BookProgressCard key={book.id} book={book} />
                ))}
              </div>
            )}
          </section>
        </>
      )}

      {uploadOpen && (
        <UploadBookModal
          onClose={() => setUploadOpen(false)}
          onSuccess={(msg, bookId) => {
            setUploadOpen(false);
            setNotice(msg);
            void load();
            if (bookId) {
              router.push(`/dashboard/books/${bookId}`);
            }
          }}
        />
      )}
    </div>
  );
}

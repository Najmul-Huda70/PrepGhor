import Link from "next/link";
import ProgressRing from "./ProgressRing";
import { BookIcon } from "./Icons";
import { getBookVisualStatus, type BookSummaryLike, type BookTone } from "./api";

const textTone: Record<BookTone, string> = {
  blue: "text-[#0262D9]",
  green: "text-[#138552]",
  purple: "text-[#6D3FE0]",
  orange: "text-[#E07A00]",
  red: "text-[#C62828]",
};

export type BookCardData = BookSummaryLike & {
  id: number;
  title: string;
  subject: string;
};

export default function BookProgressCard({ book }: { book: BookCardData }) {
  const status = getBookVisualStatus(book);

  return (
    <Link
      href={`/dashboard/books/${book.id}`}
      className="group block rounded-2xl border border-[#E3EAF4] bg-white p-5 shadow-[0_1px_2px_rgba(1,43,114,0.03)] transition hover:-translate-y-0.5 hover:border-[#BFD2F2] hover:shadow-[0_8px_24px_rgba(1,43,114,0.07)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0262D9]"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate text-base font-bold text-[#012B72] group-hover:text-[#0262D9]">
            {book.title}
          </h3>
          <p className="mt-1 truncate text-xs text-[#64748B]">
            {book.subject} · {book.pages} pages
          </p>
        </div>
        <span className={`shrink-0 ${textTone[status.tone]}`}>
          <BookIcon className="h-5 w-5" />
        </span>
      </div>

      <div className="mt-5 flex items-center gap-4">
        <ProgressRing percent={status.percent} tone={status.tone} />
        <div className="min-w-0">
          <p className="text-xs font-medium text-[#64748B]">Review progress</p>
          <p className={`mt-1 text-sm font-semibold ${textTone[status.tone]}`}>
            {status.label}
          </p>
        </div>
      </div>
    </Link>
  );
}

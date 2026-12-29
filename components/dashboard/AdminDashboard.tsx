"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import Modal from "@/components/ui/Modal";
import type { getDashboard } from "@/lib/services/pipeline.service";

type Data = Awaited<ReturnType<typeof getDashboard>>;
type Row = Data["books"][number];

export default function AdminDashboard({ isAdmin }: { isAdmin: boolean }) {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState("");
  const [cleanupBook, setCleanupBook] = useState<Row | null>(null);

  const load = useCallback(async () => {
    const result = await (await fetch("/api/admin/dashboard")).json();
    if (result.success) setData(result.data);
    else setError(result.error ?? "Could not load the dashboard.");
  }, []);

  useEffect(() => {
    const first = setTimeout(load, 0);
    const timer = setInterval(load, 5000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [load]);

  async function act(bookId: number, action: string) {
    setError("");
    const response = await fetch(`/api/books/${bookId}/actions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    const result = await response.json();
    if (!result.success) setError(result.error ?? "Action failed.");
    await load();
  }

  if (!data) return <p className="text-sm text-gray-500">{error || "Loading..."}</p>;

  const cards = [
    ["মোট Book", data.totalBooks],
    ["Storage-এ PDF", `${data.storage.used} / ${data.storage.limit}`],
    ["Published MCQ", data.publishedMcqs],
  ];
  const button = "rounded-lg border border-gray-300 px-3 py-1.5 text-sm hover:bg-gray-50 disabled:opacity-40";

  return (
    <div className="space-y-6">
      {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      <div className="grid gap-3 sm:grid-cols-3">
        {cards.map(([label, value]) => (
          <div key={label} className="rounded-xl border border-gray-200 bg-white p-4">
            <p className="text-sm text-gray-500">{label}</p>
            <p className="text-2xl font-bold">{value}</p>
          </div>
        ))}
      </div>

      {data.books.map((book) => (
        <section key={book.id} className="rounded-xl border border-gray-200 bg-white p-4">
          <h2 className="font-semibold">{book.title}</h2>
          <p className="text-sm text-gray-500">{book.subject}</p>
          <dl className="mt-3 grid grid-cols-2 gap-2 text-sm sm:grid-cols-3 lg:grid-cols-6">
            {[
              ["PDF Processing", book.processing ?? (book.hasPdf ? "Uploaded" : "No PDF")],
              ["AI Generation", `${book.aiDone}/${book.pages} pages${book.aiFailed ? `, ${book.aiFailed} failed` : ""}`],
              ["AI Correction", `${book.checked}/${book.mcqs}, ${book.suspicious} suspicious`],
              ["Manual Review", `${book.reviewed}/${book.mcqs}`],
              ["Published", `${book.published}${book.allPublished ? " (all)" : ""}`],
              ["Cleanup", book.cleanup],
            ].map(([label, value]) => (
              <div key={label}>
                <dt className="text-gray-500">{label}</dt>
                <dd className="font-medium">{value}</dd>
              </div>
            ))}
          </dl>
          {[book.processingError, book.cleanupError].filter(Boolean).map((message) => (
            <p key={message} className="mt-2 text-xs break-words text-red-600">{message}</p>
          ))}
          <div className="mt-3 flex flex-wrap gap-2">
            <button className={button} onClick={() => act(book.id, "generate")}
              disabled={book.processing !== "COMPLETED" || book.cleanup === "DONE" ||
                (book.aiDone + book.aiActive >= book.pages && !book.checkFailed)}>
              {book.aiActive ? "Generating..." : "Generate MCQs"}
            </button>
            {book.processing === "FAILED" && (
              <button className={button} onClick={() => act(book.id, "retry")}>Retry processing</button>
            )}
            <Link className={button} href={`/dashboard/review/${book.id}`}>Review</Link>
            <button className={button} disabled={!book.approvedUnpublished}
              onClick={() => act(book.id, "publish")}>
              Publish approved ({book.approvedUnpublished})
            </button>
            {isAdmin && (
              <button className={button} disabled={!book.canCleanup || book.cleanup === "QUEUED"}
                onClick={() => setCleanupBook(book)}>
                Delete PDF & images
              </button>
            )}
          </div>
        </section>
      ))}

      {cleanupBook && (
        <Modal title="PDF ও Page Image মুছে ফেলবেন?" confirmLabel="Delete"
          onClose={() => setCleanupBook(null)}
          onConfirm={() => {
            void act(cleanupBook.id, "cleanup");
            setCleanupBook(null);
          }}>
          {cleanupBook.title}: Book ও MCQ থাকবে, কিন্তু file আর ফেরত আনা যাবে না।
        </Modal>
      )}
    </div>
  );
}

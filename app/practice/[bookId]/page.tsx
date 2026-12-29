import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAuthPage } from "@/lib/rbac";
import { prisma } from "@/lib/prisma";

const PAGE_SIZE = 30;

export default async function PracticePage({ params, searchParams }: {
  params: Promise<{ bookId: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  await requireAuthPage();
  const id = Number((await params).bookId);
  if (!Number.isSafeInteger(id) || id <= 0) notFound();
  const current = Math.max(1, Math.floor(Number((await searchParams).page) || 1));

  const book = await prisma.book.findUnique({ where: { id }, select: { title: true } });
  if (!book) notFound();
  const where = { published: true, page: { bookId: id } };
  const [mcqs, total] = await Promise.all([
    prisma.mcq.findMany({
      where,
      orderBy: [{ page: { number: "asc" } }, { id: "asc" }],
      skip: (current - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: {
        options: { orderBy: { sortOrder: "asc" } },
        topic: { select: { name: true } },
        examTags: { include: { examTag: true } },
      },
    }),
    prisma.mcq.count({ where }),
  ]);

  return (
    <main className="min-h-screen bg-gray-50 px-4 py-8 text-gray-900">
      <div className="mx-auto max-w-3xl space-y-4">
        <Link href="/dashboard" className="text-sm text-blue-600">← Books</Link>
        <h1 className="text-2xl font-bold">{book.title}</h1>
        {mcqs.map((mcq) => (
          <article key={mcq.id} className="rounded-xl border border-gray-200 bg-white p-4">
            <p className="text-xs text-gray-500">
              {mcq.topic.name}
              {mcq.examTags.map((t) => ` · ${t.examTag.name} ${t.examTag.year ?? ""}`)}
            </p>
            <h2 className="mt-1 font-medium whitespace-pre-wrap">{mcq.questionNo}. {mcq.question}</h2>
            <ul className="mt-2 space-y-1 text-sm">
              {mcq.options.map((o) => <li key={o.id}>{o.label}) {o.text}</li>)}
            </ul>
            <details className="mt-3 text-sm">
              <summary className="cursor-pointer text-blue-600">উত্তর দেখুন</summary>
              <p className="mt-1 font-medium">সঠিক উত্তর: {mcq.options.find((o) => o.isCorrect)?.label}</p>
              {mcq.explanation && <p className="mt-1 whitespace-pre-wrap">{mcq.explanation}</p>}
            </details>
          </article>
        ))}
        {total === 0 && <p className="text-sm text-gray-500">এখনো কোনো MCQ publish হয়নি।</p>}
        <nav className="flex justify-between text-sm text-blue-600">
          {current > 1 ? <Link href={`?page=${current - 1}`}>← আগের</Link> : <span />}
          {current * PAGE_SIZE < total && <Link href={`?page=${current + 1}`}>পরের →</Link>}
        </nav>
      </div>
    </main>
  );
}

import { requireAuthPage } from "@/lib/rbac";
import PdfReader from "@/components/reader/PdfReader";

type ReaderPageProps = {
  params: Promise<{
    bookId: string;
  }>;
};

export default async function ReaderPage({
  params,
}: ReaderPageProps) {
  await requireAuthPage();

  const { bookId } = await params;

  return <PdfReader bookId={bookId} />;
}
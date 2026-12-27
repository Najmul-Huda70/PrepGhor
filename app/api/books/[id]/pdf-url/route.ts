import { requireAuthApi } from "@/lib/rbac";
import { getBookById } from "@/lib/services/book.service";
import { createPresignedDownloadUrl } from "@/lib/storage/b2";
import { parseIntId } from "@/lib/api-response";

type Params = {
  params: Promise<{ id: string }>;
};

export async function GET(_request: Request, { params }: Params) {
  const { session, response } = await requireAuthApi();

  if (response || !session) {
    return response;
  }

  const { id: rawId } = await params;
  const id = parseIntId(rawId);

  if (!id) {
    return Response.json(
      { success: false, error: "Invalid book id" },
      { status: 400 }
    );
  }

  try {
    const book = await getBookById(id);

    if (!book) {
      return Response.json(
        { success: false, error: "Book not found" },
        { status: 404 }
      );
    }

    if (!book.pdfKey) {
      return Response.json(
        { success: false, error: "PDF not available for this book" },
        { status: 404 }
      );
    }

    const url = await createPresignedDownloadUrl({
      key: book.pdfKey,
      expiresIn: 3600,
    });

    return Response.json(
      {
        success: true,
        data: {
          url,
          title: book.title,
        },
      },
      {
        headers: {
          "Cache-Control": "private, no-store",
        },
      }
    );
  } catch (error) {
    console.error("PDF URL generation failed:", error);

    return Response.json(
      { success: false, error: "Failed to generate PDF URL" },
      { status: 500 }
    );
  }
}
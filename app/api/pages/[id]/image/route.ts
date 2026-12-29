import { NextResponse } from "next/server";

import { requireAuthApi } from "@/lib/rbac";
import { prisma } from "@/lib/prisma";
import { getFile } from "@/lib/storage/b2";

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Params) {
  const { response } = await requireAuthApi();
  if (response) return response;

  const { id: rawId } = await params;
  const pageId = Number(rawId);

  if (!Number.isSafeInteger(pageId) || pageId <= 0) {
    return NextResponse.json({ error: "Invalid page id" }, { status: 400 });
  }

  try {
    const page = await prisma.page.findUnique({
      where: { id: pageId },
      select: { imageKey: true, status: true },
    });

    if (!page || page.status !== "DONE" || !page.imageKey) {
      return NextResponse.json({ error: "Page image not found" }, { status: 404 });
    }

    const file = await getFile(page.imageKey);

    if (!file.Body) {
      return NextResponse.json({ error: "Page image not found" }, { status: 404 });
    }

    return new NextResponse(file.Body.transformToWebStream(), {
      status: 200,
      headers: {
        "Content-Type": file.ContentType || "image/png",
        "Cache-Control": "private, max-age=3600, immutable",
        "Vary": "Cookie",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    const isNotFound =
      error &&
      typeof error === "object" &&
      "$metadata" in error &&
      (error as { $metadata?: { httpStatusCode?: number } }).$metadata
        ?.httpStatusCode === 404;

    if (isNotFound) {
      return NextResponse.json({ error: "Page image not found" }, { status: 404 });
    }

    console.error("Failed to serve page image:", error);
    return NextResponse.json(
      { error: "Failed to load page image" },
      { status: 500 },
    );
  }
}

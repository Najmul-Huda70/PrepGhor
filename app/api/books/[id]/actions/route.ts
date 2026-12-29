import { requireRoleApi } from "@/lib/rbac";
import { fail, handlePrismaError, ok, parseIntId } from "@/lib/api-response";
import { queueGeneration, retryProcessing } from "@/lib/services/pipeline.service";
import { publishBook } from "@/lib/services/review.service";
import { prisma } from "@/lib/prisma";

type Params = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Params) {
  const { session, response } = await requireRoleApi(["ADMIN", "MODERATOR"]);
  if (response || !session) return response;

  const id = parseIntId((await params).id);
  if (!id) return fail("Invalid book id");

  try {
    const { action } = await request.json();

    if (action === "generate") return ok(await queueGeneration(id));
    if (action === "publish") return ok({ published: await publishBook(id) });
    if (action === "retry") {
      await retryProcessing(id);
      return ok({ queued: true });
    }
    if (action === "cleanup") {
      // Deleting files cannot be undone, so only admins may ask for it.
      if (session.user.role !== "ADMIN") return fail("Admin only", 403);
      await prisma.book.update({
        where: { id },
        data: { cleanupRequestedAt: new Date(), cleanupError: null },
      });
      return ok({ queued: true });
    }

    return fail("Unknown action");
  } catch (err) {
    if (err instanceof Error && err.message === "NOTHING_TO_RETRY") {
      return fail("There is no failed processing job to retry.", 409);
    }
    return handlePrismaError(err);
  }
}

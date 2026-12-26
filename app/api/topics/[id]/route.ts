import { requireRoleApi } from "@/lib/rbac";
import { updateTopicSchema } from "@/lib/validations/curriculum";
import { fail, handlePrismaError, ok, parseIntId } from "@/lib/api-response";
import {
  deleteTopic,
  getTopicById,
  updateTopic,
} from "@/lib/services/topic.service";

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Params) {
  const { id: rawId } = await params;
  const id = parseIntId(rawId);
  if (!id) return fail("Invalid topic id", 400);

  try {
    const topic = await getTopicById(id);
    if (!topic) return fail("Topic not found", 404);
    return ok(topic);
  } catch (err) {
    return handlePrismaError(err);
  }
}

export async function PATCH(request: Request, { params }: Params) {
  const { response } = await requireRoleApi(["ADMIN", "MODERATOR"]);
  if (response) return response;

  const { id: rawId } = await params;
  const id = parseIntId(rawId);
  if (!id) return fail("Invalid topic id", 400);

  try {
    const body = await request.json();
    const parsed = updateTopicSchema.safeParse(body);

    if (!parsed.success) {
      return fail("Validation failed", 400, parsed.error.flatten().fieldErrors);
    }

    const topic = await updateTopic(id, parsed.data);
    return ok(topic);
  } catch (err) {
    return handlePrismaError(err);
  }
}

export async function DELETE(_request: Request, { params }: Params) {
  const { response } = await requireRoleApi(["ADMIN"]);
  if (response) return response;

  const { id: rawId } = await params;
  const id = parseIntId(rawId);
  if (!id) return fail("Invalid topic id", 400);

  try {
    await deleteTopic(id);
    return ok({ deleted: true, id });
  } catch (err) {
    return handlePrismaError(err);
  }
}

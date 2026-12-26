import { requireRoleApi } from "@/lib/rbac";
import { createTopicSchema } from "@/lib/validations/curriculum";
import { fail, handlePrismaError, ok, parseIntId } from "@/lib/api-response";
import { createTopic, getTopics } from "@/lib/services/topic.service";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const subjectIdParam = searchParams.get("subjectId");

  let subjectId: number | undefined;
  if (subjectIdParam !== null) {
    const parsedId = parseIntId(subjectIdParam);
    if (!parsedId) return fail("Invalid subjectId query parameter", 400);
    subjectId = parsedId;
  }

  try {
    const topics = await getTopics(subjectId);
    return ok(topics);
  } catch (err) {
    return handlePrismaError(err);
  }
}

export async function POST(request: Request) {
  const { response } = await requireRoleApi(["ADMIN", "MODERATOR"]);
  if (response) return response;

  try {
    const body = await request.json();
    const parsed = createTopicSchema.safeParse(body);

    if (!parsed.success) {
      return fail("Validation failed", 400, parsed.error.flatten().fieldErrors);
    }

    const topic = await createTopic(parsed.data);
    return ok(topic, 201);
  } catch (err) {
    return handlePrismaError(err);
  }
}

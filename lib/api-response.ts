import { NextResponse } from "next/server";

export function ok<T>(data: T, status = 200) {
  return NextResponse.json({ success: true, data }, { status });
}

export function fail(error: string, status = 400, details?: unknown) {
  return NextResponse.json(
    { success: false, error, ...(details ? { details } : {}) },
    { status }
  );
}

export function parseIntId(raw: string): number | null {
  const num = Number(raw);
  if (!Number.isInteger(num) || num <= 0) return null;
  return num;
}

export function handlePrismaError(err: unknown) {
  const code = (err as { code?: string })?.code;

  if (code === "P2002") {
    return fail("A record with this value already exists.", 409);
  }
  if (code === "P2003") {
    return fail("Referenced record does not exist or is still in use.", 409);
  }
  if (code === "P2025") {
    return fail("Record not found.", 404);
  }

  console.error("[API_ERROR]", err);
  return fail("Internal server error.", 500);
}

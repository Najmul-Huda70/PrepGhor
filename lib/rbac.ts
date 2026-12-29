import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { auth } from "./auth";
import type { UserRole } from "@/app/generated/prisma/client";

export async function getSession() {
  return auth.api.getSession({
    headers: await headers(),
  });
}

export async function requireAuth() {
  const session = await getSession();
  if (!session) {
    throw new Error("UNAUTHORIZED");
  }
  return session;
}

export async function requireRole(allowedRoles: UserRole[]) {
  const session = await requireAuth();
  const userRole = (session.user.role ?? "USER") as UserRole;

  if (!allowedRoles.includes(userRole)) {
    throw new Error("FORBIDDEN");
  }

  return session;
}

export async function isStaff() {
  const session = await getSession();
  const role = (session?.user.role ?? "USER") as UserRole;
  return Boolean(session) && (role === "ADMIN" || role === "MODERATOR");
}

// Server Component / Page-এর জন্য (সরাসরি redirect করবে)
export async function requireAuthPage(redirectTo = "/login") {
  const session = await getSession();
  if (!session) {
    redirect(redirectTo);
  }
  return session;
}

export async function requireRolePage(
  allowedRoles: UserRole[],
  fallbackUrl = "/dashboard"
) {
  const session = await requireAuthPage("/login");
  const userRole = (session.user.role ?? "USER") as UserRole;

  if (!allowedRoles.includes(userRole)) {
    redirect(fallbackUrl);
  }
  return session;
}

// API Route-এর জন্য (সরাসরি 401 / 403 NextResponse রিটার্ন করবে)
export async function requireAuthApi() {
  const session = await getSession();
  if (!session) {
    return {
      session: null,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }
  return { session, response: null };
}

export async function requireRoleApi(allowedRoles: UserRole[]) {
  const { session, response } = await requireAuthApi();
  if (response || !session) {
    return { session: null, response };
  }

  const userRole = (session.user.role ?? "USER") as UserRole;
  if (!allowedRoles.includes(userRole)) {
    return {
      session: null,
      response: NextResponse.json(
        { error: "Forbidden: Insufficient permissions" },
        { status: 403 }
      ),
    };
  }

  return { session, response: null };
}

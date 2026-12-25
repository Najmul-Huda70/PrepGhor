import { headers } from "next/headers";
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

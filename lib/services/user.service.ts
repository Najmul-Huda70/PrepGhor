import crypto from "node:crypto";
import { prisma } from "@/lib/prisma";
import type { UserRole } from "@/app/generated/prisma/client";

const safeUserSelect = {
  id: true,
  name: true,
  email: true,
  emailVerified: true,
  image: true,
  role: true,
  createdAt: true,
  updatedAt: true,
  _count: {
    select: {
      createdPages: true,
      reviewedMcqs: true,
      sessions: true,
    },
  },
} as const;

export async function getUsers(filters?: { role?: UserRole; q?: string }) {
  const query = filters?.q?.trim();

  return prisma.user.findMany({
    where: {
      ...(filters?.role ? { role: filters.role } : {}),
      ...(query
        ? {
            OR: [
              { name: { contains: query, mode: "insensitive" } },
              { email: { contains: query, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    orderBy: { createdAt: "desc" },
    select: safeUserSelect,
  });
}

export async function getUserById(id: string) {
  return prisma.user.findUnique({
    where: { id },
    select: safeUserSelect,
  });
}

export async function createUser(data: {
  name: string;
  email: string;
  role?: UserRole;
  emailVerified?: boolean;
}) {
  return prisma.user.create({
    data: {
      id: crypto.randomUUID(),
      name: data.name,
      email: data.email,
      role: data.role ?? "USER",
      emailVerified: data.emailVerified ?? false,
    },
    select: safeUserSelect,
  });
}

export async function updateUser(
  id: string,
  actorId: string,
  data: {
    name?: string;
    role?: UserRole;
    emailVerified?: boolean;
  }
) {
  if (id === actorId && data.role && data.role !== "ADMIN") {
    throw new Error("SELF_ROLE_DOWNGRADE");
  }

  return prisma.user.update({
    where: { id },
    data,
    select: safeUserSelect,
  });
}

export async function deleteUser(id: string, actorId: string) {
  if (id === actorId) {
    throw new Error("SELF_DELETE");
  }

  return prisma.user.delete({
    where: { id },
    select: { id: true },
  });
}

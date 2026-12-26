import { z } from "zod";

export const userRoleEnum = z.enum(["USER", "MODERATOR", "ADMIN"]);

export const createUserSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(120),
  email: z.string().trim().email("Valid email is required").toLowerCase(),
  role: userRoleEnum.optional(),
  emailVerified: z.boolean().optional(),
});

export const updateUserSchema = z
  .object({
    name: z.string().trim().min(1).max(120).optional(),
    role: userRoleEnum.optional(),
    emailVerified: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Provide at least one field to update",
  });

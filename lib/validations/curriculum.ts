import { z } from "zod";

export const createSubjectSchema = z.object({
  name: z.string().trim().min(1, "Subject name is required").max(120),
});

export const updateSubjectSchema = createSubjectSchema;

export const createTopicSchema = z.object({
  subjectId: z.coerce.number().int().positive("Valid subjectId is required"),
  name: z.string().trim().min(1, "Topic name is required").max(120),
});

export const updateTopicSchema = z.object({
  subjectId: z.coerce.number().int().positive().optional(),
  name: z.string().trim().min(1).max(120).optional(),
}).refine((data) => data.subjectId !== undefined || data.name !== undefined, {
  message: "Provide at least subjectId or name to update",
});

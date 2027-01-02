import { z } from "zod";

// --- Book ---
export const createBookSchema = z.object({
  subjectId: z.coerce.number().int().positive("Valid subjectId is required"),
  title: z.string().trim().min(1, "Book title is required").max(200),
  author: z.string().trim().max(120).optional().nullable(),
  edition: z.string().trim().max(60).optional().nullable(),
});

export const updateBookSchema = createBookSchema.partial().refine(
  (data) => Object.keys(data).length > 0,
  { message: "Provide at least one field to update" }
);

// --- Page ---
export const pageStatusEnum = z.enum(["PENDING", "PROCESSING", "DONE", "FAILED"]);

export const createPageSchema = z.object({
  bookId: z.coerce.number().int().positive("Valid bookId is required"),
  number: z.coerce.number().int().positive("Valid page number is required"),
  imageUrl: z.string().trim().url("Valid imageUrl is required"),
  publicId: z.string().trim().min(1, "publicId is required"),
  status: pageStatusEnum.optional(),
});

export const updatePageSchema = z
  .object({
    number: z.coerce.number().int().positive().optional(),
    imageUrl: z.string().trim().url().optional(),
    status: pageStatusEnum.optional(),
    error: z.string().trim().nullable().optional(),
    attempts: z.coerce.number().int().min(0).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Provide at least one field to update",
  });

// --- ExamTag ---
export const createExamTagSchema = z.object({
  name: z.string().trim().min(1, "Exam tag name is required").max(100),
  year: z.coerce.number().int().min(1950).max(2100).optional().nullable(),
});

export const updateExamTagSchema = createExamTagSchema.partial().refine(
  (data) => Object.keys(data).length > 0,
  { message: "Provide at least one field to update" }
);

// --- MCQ & Options ---
export const mcqOptionInputSchema = z.object({
  sortOrder: z.coerce.number().int().min(1),
  label: z.string().trim().min(1).max(10),
  text: z.string().trim().min(1, "Option text is required"),
  isCorrect: z.boolean().default(false),
  isBookAnswer: z.boolean().default(false),
  isAiAnswer: z.boolean().default(false),
});

export const createMcqSchema = z.object({
  pageId: z.coerce.number().int().positive("Valid pageId is required"),
  topicId: z.coerce.number().int().positive("Valid topicId is required"),
  questionNo: z.string().trim().min(1).max(30),
  question: z.string().trim().min(1, "Question text is required"),
  explanation: z.string().trim().optional().nullable(),
  needsReview: z.boolean().optional(),
  note: z.string().trim().optional().nullable(),
  options: z
    .array(mcqOptionInputSchema)
    .min(2, "At least 2 options are required")
    .refine((o) => o.filter((x) => x.isCorrect).length <= 1, "Only one correct answer"),
  examTagIds: z.array(z.coerce.number().int().positive()).optional(),
});

export const updateMcqSchema = z
  .object({
    pageId: z.coerce.number().int().positive().optional(),
    topicId: z.coerce.number().int().positive().optional(),
    questionNo: z.string().trim().min(1).max(30).optional(),
    question: z.string().trim().min(1).optional(),
    explanation: z.string().trim().nullable().optional(),
    needsReview: z.boolean().optional(),
      note: z.string().trim().nullable().optional(),
    options: z.array(mcqOptionInputSchema).min(2).optional(),
    examTagIds: z.array(z.coerce.number().int().positive()).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "Provide at least one field to update",
  });

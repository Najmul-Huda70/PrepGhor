import { z } from "zod";

export const MAX_PDF_SIZE = 500 * 1024 * 1024;

export const pdfFileSchema = z
  .instanceof(File, { message: "A PDF file is required." })
  .refine((file) => file.size > 0, {
    message: "PDF file cannot be empty.",
  })
  .refine((file) => file.size <= MAX_PDF_SIZE, {
    message: "PDF file cannot exceed 500 MB.",
  })
  .refine(
    (file) => file.name.toLowerCase().endsWith(".pdf"),
    {
      message: "Only .pdf files are allowed.",
    }
  )
  .refine(
    (file) =>
      file.type === "application/pdf" ||
      file.type === "",
    {
      message: "Invalid PDF MIME type.",
    }
  );

export async function validatePdfFile(file: File) {
  const validation = pdfFileSchema.safeParse(file);

  if (!validation.success) {
    return {
      success: false as const,
      error: validation.error.issues[0]?.message ?? "Invalid PDF file.",
    };
  }

  const header = new Uint8Array(
    await file.slice(0, 5).arrayBuffer()
  );

  const signature = new TextDecoder().decode(header);

  if (signature !== "%PDF-") {
    return {
      success: false as const,
      error: "Invalid PDF file signature.",
    };
  }

  return {
    success: true as const,
    data: file,
  };
}

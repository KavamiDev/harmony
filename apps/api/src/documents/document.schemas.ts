import { acceptAttachment, safeFileName } from "@harmony/domain";
import { z } from "zod";

// Medical documents are left out on purpose: health data needs a certified host (HDS).
const category = z.enum(["SCHOOL", "ADMIN", "ACTIVITY", "OTHER"]);
const name = z.string().trim().min(1).max(255).transform(safeFileName);

/** Checked before any byte is sent, then again on the stored object. */
export const uploadRequestSchema = z
  .object({ name, size: z.number().int().min(0), mime: z.string().max(255), category })
  .refine((f) => acceptAttachment({ mime: f.mime, filename: f.name, size: f.size }).ok, {
    message: "PDF, image, Word, Excel ou texte, 10 Mo au plus.",
  });

export const confirmUploadSchema = z.object({ objectKey: z.string().max(1024), name, category });

export const updateDocumentSchema = z
  .object({ name: name.optional(), category: category.optional() })
  .refine((d) => d.name || d.category, { message: "Rien à changer." });

export const documentFilterSchema = z.object({ category: category.optional() });

export type UploadRequestDto = z.infer<typeof uploadRequestSchema>;
export type ConfirmUploadDto = z.infer<typeof confirmUploadSchema>;
export type UpdateDocumentDto = z.infer<typeof updateDocumentSchema>;
export type DocumentFilterDto = z.infer<typeof documentFilterSchema>;

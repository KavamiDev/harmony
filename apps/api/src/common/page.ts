import { z } from "zod";

/** The latest items before a date: `?before=<ISO date>&limit=50`. */
export const pageSchema = z.object({
  before: z.iso.datetime().optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
});

export type PageDto = z.infer<typeof pageSchema>;

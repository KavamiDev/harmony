import { z } from "zod";

export const MESSAGE_PAGE = 50;

export const newMessageSchema = z.object({ body: z.string().trim().min(1).max(5000) });

export const messagePageSchema = z.object({
  before: z.iso.datetime().optional(),
  limit: z.coerce.number().int().min(1).max(200).default(MESSAGE_PAGE),
});

export type NewMessageDto = z.infer<typeof newMessageSchema>;
export type MessagePageDto = z.infer<typeof messagePageSchema>;

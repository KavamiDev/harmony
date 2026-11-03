import { z } from "zod";

export const newMessageSchema = z.object({ body: z.string().trim().min(1).max(5000) });

export type NewMessageDto = z.infer<typeof newMessageSchema>;

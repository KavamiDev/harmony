import { z } from "zod";

// What the mail-in Worker sends, once it has parsed the mail.

export const inboundMailSchema = z.object({
  childId: z.uuid(),
  messageId: z.string().min(1).max(1000),
  fromAddr: z.string().min(1).max(320),
  fromName: z.string().max(320).nullable(),
  subject: z.string().max(300),
  text: z.string().max(100_000),
  skippedAttachments: z.array(z.object({ name: z.string(), reason: z.string() })).max(100),
});

export const inboundDocumentSchema = z.object({
  mailId: z.uuid(),
  name: z.string().min(1).max(255),
  objectKey: z.string().min(1).max(1024),
  size: z.number().int().min(0),
  mime: z.string().min(1).max(255),
});

export type InboundMailDto = z.infer<typeof inboundMailSchema>;
export type InboundDocumentDto = z.infer<typeof inboundDocumentSchema>;

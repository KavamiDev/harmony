import { z } from "zod";

export const notificationSettingsSchema = z
  .object({ mail: z.boolean(), message: z.boolean(), change: z.boolean() })
  .partial();

export type NotificationSettingsDto = z.infer<typeof notificationSettingsSchema>;

import { normalizeEmail } from "@harmony/domain";
import { z } from "zod";

const email = z.email().max(254).transform(normalizeEmail);

export const requestCodeSchema = z.object({ email });
export const verifyCodeSchema = z.object({ email, code: z.string().regex(/^\d{6}$/) });

export type RequestCodeDto = z.infer<typeof requestCodeSchema>;
export type VerifyCodeDto = z.infer<typeof verifyCodeSchema>;

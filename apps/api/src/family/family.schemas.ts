import { isValidCycle, mondayOf, normalizeFirstName } from "@harmony/domain";
import { z } from "zod";

const displayName = z.string().trim().min(1).max(40);

export const createFamilySchema = z.object({
  displayName,
  childFirstName: displayName.refine((name) => normalizeFirstName(name) !== null, {
    message: "Au moins deux lettres.",
  }),
  cycle: z.string().refine(isValidCycle, { message: "Cycle de 7 ou 14 jours en A et B." }),
  anchor: z.iso.date().refine((day) => mondayOf(day) === day, { message: "Un lundi." }),
});

export const acceptInviteSchema = z.object({ displayName });

export type CreateFamilyDto = z.infer<typeof createFamilySchema>;
export type AcceptInviteDto = z.infer<typeof acceptInviteSchema>;

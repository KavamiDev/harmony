import { isValidCycle, isValidOverride, mondayOf } from "@harmony/domain";
import { z } from "zod";

const MAX_RANGE_DAYS = 366;
const DAY_MS = 86_400_000;

const date = z.iso.date();
const side = z.enum(["A", "B"]);
const note = z.string().trim().max(500).optional();

export const dayRangeSchema = z
  .object({ from: date, to: date })
  .refine(
    ({ from, to }) => from <= to && Date.parse(to) - Date.parse(from) <= MAX_RANGE_DAYS * DAY_MS,
    { message: "Période d'un an au plus." },
  );

export const changeSchema = z.discriminatedUnion("kind", [
  z
    .object({ kind: z.literal("OVERRIDE"), startDate: date, endDate: date, side, note })
    .refine((c) => isValidOverride(c.startDate, c.endDate), {
      message: "Du premier au dernier jour, trois mois au plus.",
    }),
  z.object({
    kind: z.literal("CYCLE"),
    cycle: z.string().refine(isValidCycle, { message: "Cycle de 7 ou 14 jours en A et B." }),
    anchor: date.refine((d) => mondayOf(d) === d, { message: "Un lundi." }),
    handoverTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
    note,
  }),
]);

export const eventRangeSchema = z
  .object({ from: z.iso.datetime(), to: z.iso.datetime() })
  .refine(({ from, to }) => from < to);

export const eventSchema = z
  .object({
    title: z.string().trim().min(1).max(120),
    startsAt: z.iso.datetime(),
    endsAt: z.iso.datetime().optional(),
    allDay: z.boolean().default(false),
    place: z.string().trim().max(200).optional(),
    notes: z.string().trim().max(2000).optional(),
  })
  .refine((e) => !e.endsAt || Date.parse(e.endsAt) >= Date.parse(e.startsAt), {
    message: "La fin doit suivre le début.",
  });

export type DayRangeDto = z.infer<typeof dayRangeSchema>;
export type ChangeDto = z.infer<typeof changeSchema>;
export type EventRangeDto = z.infer<typeof eventRangeSchema>;
export type EventDto = z.infer<typeof eventSchema>;

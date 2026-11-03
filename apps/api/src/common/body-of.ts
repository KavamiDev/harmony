import { z } from "zod";

/** Swagger body generated from the zod schema that checks it. */
export const bodyOf = (schema: z.ZodType) => ({
  schema: z.toJSONSchema(schema, { io: "input" }) as object,
});

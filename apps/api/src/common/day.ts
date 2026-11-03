/** A calendar day (YYYY-MM-DD) from a Postgres `date` column. */
export const day = (date: Date) => date.toISOString().slice(0, 10);

/** Same, for a nullable column. */
export const dayOrNull = (date: Date | null) => (date ? day(date) : null);

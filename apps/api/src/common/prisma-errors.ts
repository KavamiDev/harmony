import { Prisma } from "../generated/prisma/client";

/** A unique constraint refused the row. */
export const isDuplicate = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";

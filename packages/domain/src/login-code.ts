// Six-digit sign-in codes sent by mail. Only a hash is stored.

export const LOGIN_CODE_MAX_ATTEMPTS = 5;
const LOGIN_CODE_TTL_MS = 10 * 60_000;

export type LoginCodeCheck = "ok" | "wrong" | "expired" | "locked";

export interface LoginCodeRecord {
  codeHash: string;
  expiresAt: Date;
  attempts: number;
}

const cryptoRandom = () => (crypto.getRandomValues(new Uint32Array(1))[0] ?? 0) / 2 ** 32;

export function newLoginCode(random: () => number = cryptoRandom): string {
  return String(Math.floor(random() * 1_000_000)).padStart(6, "0");
}

export const normalizeEmail = (email: string) => email.trim().toLowerCase();

export const loginCodeExpiry = (now: number) => new Date(now + LOGIN_CODE_TTL_MS);

/** Salted with the address: the same code gives a different hash for each person. */
export async function hashLoginCode(email: string, code: string): Promise<string> {
  const data = new TextEncoder().encode(`${normalizeEmail(email)}:${code}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function checkLoginCode(
  record: LoginCodeRecord | null,
  email: string,
  code: string,
  now: number,
): Promise<LoginCodeCheck> {
  if (!record) return "wrong";
  if (record.attempts >= LOGIN_CODE_MAX_ATTEMPTS) return "locked";
  if (record.expiresAt.getTime() <= now) return "expired";
  return (await hashLoginCode(email, code)) === record.codeHash ? "ok" : "wrong";
}

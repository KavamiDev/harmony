// The child's address: <first name>.<last name>, e.g. lea.martin@<domain>.
// When it is taken, a number follows: lea.martin2, lea.martin3…

const LOCAL = /^[a-z0-9]{2,20}\.[a-z0-9]{2,24}$/;

/** Lowercase ASCII letters and digits only: "Chloé-Marie" → "chloemarie". */
export function normalizeName(name: string): string | null {
  const n = name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
    .slice(0, 20);
  return n.length >= 2 ? n : null;
}

/** "Léa", "Martin" → "lea.martin", or null when a name has no usable letters. */
export function mailLocalBase(firstName: string, lastName: string): string | null {
  const first = normalizeName(firstName);
  const last = normalizeName(lastName);
  return first && last ? `${first}.${last}` : null;
}

/** The base itself if free, otherwise the base followed by the smallest free number from 2. */
export function nextMailLocal(base: string, taken: Iterable<string>): string {
  const used = new Set(taken);
  if (!used.has(base)) return base;
  let n = 2;
  while (used.has(`${base}${n}`)) n++;
  return `${base}${n}`;
}

export const isMailLocal = (s: string) => LOCAL.test(s);

/** Local part of a recipient on our domain, or null. Accepts "Name <a@b>" forms. */
export function recipientLocal(address: string, domain: string): string | null {
  const m = address.trim().match(/<?([^<>\s@]+)@([^<>\s@]+)>?$/);
  const [, user, host] = m ?? [];
  if (!user || host?.toLowerCase() !== domain.toLowerCase()) return null;
  const local = user.toLowerCase();
  return isMailLocal(local) ? local : null;
}

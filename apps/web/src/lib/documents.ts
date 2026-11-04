// Document categories, sizes, links in mail text, and opening a private file.
import { api } from "./api";
import type { Category } from "./types";

export const CATEGORIES: Record<Category, string> = {
  SCHOOL: "École",
  ADMIN: "Administratif",
  ACTIVITY: "Activités",
  OTHER: "Autre",
};

export function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} Ko`;
  return `${(bytes / 1024 / 1024).toFixed(1).replace(".", ",")} Mo`;
}

/** Splits text into plain parts and http(s) links, for safe rendering without HTML. */
export function linkify(text: string): { text: string; href?: string }[] {
  const parts: { text: string; href?: string }[] = [];
  let last = 0;
  for (const m of text.matchAll(/https?:\/\/[^\s<>()"]+[^\s<>()".,;:!?]/g)) {
    if (m.index > last) parts.push({ text: text.slice(last, m.index) });
    parts.push({ text: m[0], href: m[0] });
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push({ text: text.slice(last) });
  return parts;
}

/** Opens a private file through a short-lived signed URL. */
export async function openDocument(id: string) {
  const tab = window.open("", "_blank"); // opened synchronously so mobile browsers do not block it
  try {
    const { url } = await api<{ url: string }>(`/documents/${id}/download`);
    if (tab) tab.location.href = url;
  } catch {
    tab?.close();
  }
}

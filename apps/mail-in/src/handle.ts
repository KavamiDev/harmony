// What happens when a mail reaches lea.martin@<domain>. Pure logic: storage is injected.

import { acceptAttachment, recipientLocal, safeFileName } from "@harmony/domain";
import PostalMime from "postal-mime";

// Same shapes as the API's /inbound routes.
export interface MailRow {
  childId: string;
  messageId: string;
  fromAddr: string;
  fromName: string | null;
  subject: string;
  text: string;
  skippedAttachments: { name: string; reason: string }[];
}

export interface DocRow {
  mailId: string;
  name: string;
  objectKey: string;
  size: number;
  mime: string;
}

export interface MailStore {
  findChild(local: string): Promise<{ id: string; familyId: string } | null>;
  /** Returns the new mail id, or null when this Message-ID is already stored. */
  insertMail(row: MailRow): Promise<string | null>;
  upload(objectKey: string, bytes: Uint8Array, mime: string): Promise<void>;
  insertDocument(row: DocRow): Promise<void>;
}

export type MailResult =
  | { status: "rejected"; reason: "unknown" }
  | { status: "duplicate" }
  | {
      status: "stored";
      mailId: string;
      saved: number;
      skipped: { name: string; reason: string }[];
    };

const MAX_TEXT = 100_000;

export async function handleMail(input: {
  raw: string | ArrayBuffer | Uint8Array;
  to: string;
  domain: string;
  store: MailStore;
}): Promise<MailResult> {
  const local = recipientLocal(input.to, input.domain);
  const child = local ? await input.store.findChild(local) : null;
  if (!child) return { status: "rejected", reason: "unknown" };

  const raw =
    typeof input.raw === "string" ? new TextEncoder().encode(input.raw) : new Uint8Array(input.raw);
  const mail = await PostalMime.parse(raw);
  const files = (mail.attachments ?? []).filter((a) => !a.related); // inline logos and signatures are dropped silently

  const accepted: { name: string; bytes: Uint8Array; mime: string; index: number }[] = [];
  const skipped: { name: string; reason: string }[] = [];
  files.forEach((a, i) => {
    const name = safeFileName(a.filename ?? "");
    const bytes =
      typeof a.content === "string"
        ? new TextEncoder().encode(a.content)
        : new Uint8Array(a.content);
    const check = acceptAttachment({
      mime: a.mimeType ?? "",
      filename: name,
      size: bytes.byteLength,
    });
    if (check.ok)
      accepted.push({ name, bytes, mime: a.mimeType || "application/octet-stream", index: i + 1 });
    else skipped.push({ name, reason: check.reason });
  });

  const mailId = await input.store.insertMail({
    childId: child.id,
    messageId: mail.messageId?.trim() || `sha256:${await sha256(raw)}`,
    fromAddr: mail.from?.address ?? "inconnu",
    fromName: mail.from?.name || null,
    subject: (mail.subject ?? "").trim().slice(0, 300),
    text: (mail.text?.trim() || htmlToText(mail.html ?? "")).slice(0, MAX_TEXT),
    skippedAttachments: skipped,
  });
  if (!mailId) return { status: "duplicate" };

  for (const f of accepted) {
    const objectKey = `${child.familyId}/mail/${mailId}/${f.index}-${f.name}`;
    await input.store.upload(objectKey, f.bytes, f.mime);
    await input.store.insertDocument({
      mailId,
      name: f.name,
      objectKey,
      size: f.bytes.byteLength,
      mime: f.mime,
    });
  }
  return { status: "stored", mailId, saved: accepted.length, skipped };
}

async function sha256(bytes: Uint8Array) {
  const digest = await crypto.subtle.digest("SHA-256", bytes as Uint8Array<ArrayBuffer>);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

const ENTITIES: Record<string, string> = {
  nbsp: " ",
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  euro: "€",
  laquo: "«",
  raquo: "»",
  rsquo: "’",
  hellip: "…",
  eacute: "é",
  egrave: "è",
  ecirc: "ê",
  euml: "ë",
  agrave: "à",
  acirc: "â",
  icirc: "î",
  iuml: "ï",
  ocirc: "ô",
  ugrave: "ù",
  ucirc: "û",
  ccedil: "ç",
  Eacute: "É",
  Egrave: "È",
  Ecirc: "Ê",
  Agrave: "À",
  Ccedil: "Ç",
};

/** Plain text from an HTML mail: no remote images, links kept as "text (url)". */
export function htmlToText(html: string): string {
  return html
    .replace(/<(style|script|head)[\s\S]*?<\/\1>/gi, "")
    .replace(/<a\s[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi, (_, href: string, text: string) => {
      const t = text.replace(/<[^>]+>/g, "").trim();
      return t && t !== href ? `${t} (${href})` : href;
    })
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|tr|h[1-6])>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&#x([0-9a-f]+);/gi, (_, h: string) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d: string) => String.fromCodePoint(Number(d)))
    .replace(/&([a-z]+);/gi, (m, n: string) => ENTITIES[n] ?? m)
    .replace(/ /g, " ")
    .split("\n")
    .map((l) => l.replace(/[ \t]+/g, " ").trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

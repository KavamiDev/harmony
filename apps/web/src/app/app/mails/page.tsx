"use client";
// The child's inbox: every mail received at the child's address, shown as plain text.
import { fmtWhen } from "@harmony/domain";
import { useCallback, useEffect, useState } from "react";
import AppShell from "@/components/AppShell";
import { Icon } from "@/components/art";
import { api } from "@/lib/api";
import { useRefresh } from "@/lib/changes";
import { formatSize, linkify, openDocument } from "@/lib/documents";
import type { FamilyData } from "@/lib/session";
import type { Mail, MailSummary } from "@/lib/types";

export default function Mails() {
  return <AppShell>{(data) => <Inbox data={data} />}</AppShell>;
}

function Inbox({ data }: { data: FamilyData }) {
  const { child } = data;
  const [mails, setMails] = useState<MailSummary[]>([]);
  const [openId, setOpenId] = useState<string | null>(null);

  const load = useCallback(
    () => api<MailSummary[]>("/mails?limit=200").then(setMails, () => {}),
    [],
  );
  useRefresh(load);
  // Opened from the home screen: /app/mails?id=…
  useEffect(() => setOpenId(new URLSearchParams(location.search).get("id")), []);

  return (
    <main className="mx-auto grid max-w-5xl gap-5 px-4 sm:px-6 md:grid-cols-[1fr_1.4fr]">
      <section
        aria-labelledby="inbox"
        className={`card overflow-hidden ${openId ? "hidden md:block" : ""}`}
      >
        <div className="border-b border-line p-5">
          <h1 id="inbox" className="font-display text-2xl font-medium">
            Mails de {child.firstName}
          </h1>
          <p className="mt-1 text-sm text-muted">
            Tout ce qui arrive à <b className="text-ink">{child.address}</b>, pour vous deux.
          </p>
        </div>
        {mails.length === 0 ? (
          <p className="p-5 text-muted">
            Aucun mail pour l'instant. Donnez l'adresse de {child.firstName} à l'école, au médecin
            ou au club.
          </p>
        ) : (
          <ul className="divide-y divide-line">
            {mails.map((m) => (
              <li key={m.id}>
                <button
                  type="button"
                  onClick={() => setOpenId(m.id)}
                  className={`block w-full px-5 py-3.5 text-left transition hover:bg-bg ${m.id === openId ? "bg-mint/60" : ""}`}
                >
                  <span className="flex items-baseline justify-between gap-3">
                    <b className="truncate text-sm">{m.fromName || m.fromAddr}</b>
                    <span className="shrink-0 text-xs text-muted">{fmtWhen(m.receivedAt)}</span>
                  </span>
                  <span className="mt-0.5 block truncate text-sm">
                    {m.subject || "(sans objet)"}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {openId ? (
        <MailView id={openId} onBack={() => setOpenId(null)} />
      ) : (
        <section className="card hidden place-items-center p-10 text-center text-muted md:grid">
          <span>
            <span className="mx-auto mb-3 grid size-14 place-items-center rounded-full bg-peach text-side-a">
              <Icon name="mail" />
            </span>
            Choisissez un mail pour le lire.
          </span>
        </section>
      )}
    </main>
  );
}

function MailView({ id, onBack }: { id: string; onBack: () => void }) {
  const [mail, setMail] = useState<Mail | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    setMail(null);
    setMissing(false);
    api<Mail>(`/mails/${id}`).then(setMail, () => setMissing(true));
  }, [id]);

  if (missing)
    return (
      <section className="card p-6 text-muted">
        Ce mail est introuvable.{" "}
        <button type="button" onClick={onBack} className="font-bold text-brand">
          Retour
        </button>
      </section>
    );
  if (!mail) return <section className="card p-6 text-muted">Chargement…</section>;

  return (
    <article aria-labelledby="mail-subject" className="card p-5 sm:p-6">
      <button
        type="button"
        onClick={onBack}
        className="mb-3 text-sm font-bold text-brand md:hidden"
      >
        ← Tous les mails
      </button>
      <h2 id="mail-subject" className="font-display text-2xl font-medium">
        {mail.subject || "(sans objet)"}
      </h2>
      <p className="mt-2 text-sm text-muted">
        De <b className="text-ink">{mail.fromName || mail.fromAddr}</b>
        {mail.fromName && <> &lt;{mail.fromAddr}&gt;</>} · {fmtWhen(mail.receivedAt)}
      </p>
      <div className="mt-5 text-[15px] leading-relaxed break-words whitespace-pre-wrap">
        {withOffsets(linkify(mail.text || "(message vide)")).map(({ at, text, href }) =>
          href ? (
            <a
              key={at}
              href={href}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className="font-semibold text-brand underline"
            >
              {text}
            </a>
          ) : (
            <span key={at}>{text}</span>
          ),
        )}
      </div>

      {(mail.documents.length > 0 || mail.skippedAttachments.length > 0) && (
        <div className="mt-6 space-y-2 border-t border-line pt-4">
          <h3 className="text-sm font-bold">Pièces jointes</h3>
          {mail.documents.map((f) => (
            <button
              type="button"
              key={f.id}
              onClick={() => openDocument(f.id)}
              className="flex w-full items-center gap-3 rounded-2xl bg-bg p-3 text-left hover:bg-mint"
            >
              <span className="grid size-10 place-items-center rounded-xl bg-white text-brand">
                <Icon name="folder" className="size-5" />
              </span>
              <span className="min-w-0 flex-1">
                <b className="block truncate text-sm">{f.name}</b>
                <span className="text-xs text-muted">
                  {formatSize(f.size)} · rangée dans Documents
                </span>
              </span>
            </button>
          ))}
          {mail.skippedAttachments.map((s) => (
            <p key={s.name} className="rounded-2xl bg-butter/70 px-3 py-2 text-sm text-[#7a5f0c]">
              « {s.name} » n'a pas été gardée (
              {s.reason === "too_big" ? "plus de 10 Mo" : "type de fichier non accepté"}).
            </p>
          ))}
        </div>
      )}
      <p className="mt-6 text-xs text-muted">
        Affiché en texte seul : pas d'images distantes ni de suivi de lecture.
      </p>
    </article>
  );
}

/** Each part with where it starts in the text: a stable key. */
function withOffsets(parts: { text: string; href?: string }[]) {
  let at = 0;
  return parts.map((p) => {
    const part = { ...p, at };
    at += p.text.length;
    return part;
  });
}

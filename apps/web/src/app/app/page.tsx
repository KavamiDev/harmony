"use client";
// The parent home screen.
import { fmtWhen } from "@harmony/domain";
import Link from "next/link";
import { useCallback, useState } from "react";
import AddressKit from "@/components/AddressKit";
import AppShell from "@/components/AppShell";
import { Icon, Meadow } from "@/components/art";
import ChangeRequests from "@/components/ChangeRequests";
import TodayCard, { SIDE_STYLE } from "@/components/TodayCard";
import { copyText } from "@/components/ui";
import { api, send } from "@/lib/api";
import { useCustodyChanges, useRefresh } from "@/lib/changes";
import type { FamilyData } from "@/lib/session";
import type { CalendarEvent, MailSummary, Message } from "@/lib/types";

export default function Home() {
  return <AppShell>{(data) => <HomeContent data={data} />}</AppShell>;
}

function HomeContent({ data }: { data: FamilyData }) {
  const [mails, setMails] = useState<MailSummary[]>([]);
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const { members, child, names } = data;
  const changes = useCustodyChanges(data);

  const load = useCallback(() => {
    const now = new Date();
    const inAYear = new Date(now.getTime() + 365 * 86_400_000);
    api<MailSummary[]>("/mails?limit=3").then(setMails, () => {});
    api<CalendarEvent[]>(`/events?from=${now.toISOString()}&to=${inAYear.toISOString()}`).then(
      (rows) => setEvents(rows.slice(0, 3)),
      () => {},
    );
    api<Message[]>("/messages?limit=2").then(setMessages, () => {});
  }, []);
  useRefresh(load);

  return (
    <main className="mx-auto grid max-w-5xl gap-5 px-4 sm:px-6 md:grid-cols-[1.3fr_1fr]">
      {members.length < 2 && <InviteCard child={child.firstName} />}

      <ChangeRequests data={data} pending={changes.pending} onChange={changes.reload} />

      <TodayCard
        plan={child.custody}
        child={child.firstName}
        names={names}
        handoverTime={child.custody.handoverTime}
        overrides={changes.overrides}
      />

      <section aria-labelledby="mails" className="card p-5 sm:p-6">
        <div className="flex items-center justify-between gap-2">
          <h2 id="mails" className="flex items-center gap-2 text-lg font-bold">
            <span className="grid size-9 place-items-center rounded-full bg-peach text-side-a">
              <Icon name="mail" className="size-5" />
            </span>
            Mails de {child.firstName}
          </h2>
          <Link href="/app/mails" className="text-sm font-bold text-brand hover:underline">
            Tout voir
          </Link>
        </div>
        <AddressLine address={child.address} />
        <AddressKit data={data} />
        {mails.length === 0 ? (
          <p className="mt-4 rounded-2xl bg-bg px-4 py-3 text-sm text-muted">
            Aucun mail pour l'instant. Donnez cette adresse à l'école, au médecin, au club : leurs
            mails arriveront ici, chez vous deux.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-line">
            {mails.map((m) => (
              <li key={m.id} className="py-3">
                <Link href={`/app/mails?id=${m.id}`} className="block">
                  <div className="flex items-baseline justify-between gap-3">
                    <b className="truncate text-sm">{m.fromName || m.fromAddr}</b>
                    <span className="shrink-0 text-xs text-muted">{fmtWhen(m.receivedAt)}</span>
                  </div>
                  <p className="mt-0.5 truncate text-sm text-muted">
                    {m.subject || "(sans objet)"}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="agenda" className="card p-5 sm:p-6">
        <div className="flex items-center justify-between gap-2">
          <h2 id="agenda" className="flex items-center gap-2 text-lg font-bold">
            <span className="grid size-9 place-items-center rounded-full bg-mint text-brand">
              <Icon name="calendar" className="size-5" />
            </span>
            À venir
          </h2>
          <Link href="/app/calendrier" className="text-sm font-bold text-brand hover:underline">
            Calendrier
          </Link>
        </div>
        {events.length === 0 ? (
          <p className="mt-4 rounded-2xl bg-bg px-4 py-3 text-sm text-muted">
            Aucun rendez-vous prévu. Ajoutez-en depuis le calendrier.
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {events.map((e) => (
              <li key={e.id}>
                <b>{e.title}</b> <span className="text-sm text-muted">· {fmtWhen(e.startsAt)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="last-messages" className="card p-5 sm:p-6 md:col-span-2">
        <div className="flex items-center justify-between gap-2">
          <h2 id="last-messages" className="flex items-center gap-2 text-lg font-bold">
            <span className="grid size-9 place-items-center rounded-full bg-butter text-[#9a7a12]">
              <Icon name="chat" className="size-5" />
            </span>
            Messages
          </h2>
          <Link href="/app/messages" className="text-sm font-bold text-brand hover:underline">
            Ouvrir
          </Link>
        </div>
        {messages.length === 0 ? (
          <p className="mt-4 rounded-2xl bg-bg px-4 py-3 text-sm text-muted">
            Pas encore de message entre vous.
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {messages.map((m) => (
              <li
                key={m.id}
                className={`rounded-2xl px-4 py-2.5 ${m.author ? SIDE_STYLE[m.author.side].soft : "bg-bg"}`}
              >
                <p className="line-clamp-2 text-[15px]">{m.body}</p>
                <p className="mt-0.5 text-xs text-muted">
                  {m.author?.displayName ?? "Ancien membre"} · {fmtWhen(m.createdAt)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}

function AddressLine({ address }: { address: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="mt-3 flex items-center justify-between gap-2 rounded-2xl bg-peach/50 py-2 pr-2 pl-4">
      <span className="truncate font-bold">{address}</span>
      <button
        type="button"
        onClick={() => copyText(address, setCopied)}
        className="shrink-0 rounded-full bg-white px-3 py-1.5 text-sm font-bold text-side-a shadow-sm"
      >
        {copied ? "Copiée ✓" : "Copier"}
      </button>
    </div>
  );
}

function InviteCard({ child }: { child: string }) {
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");

  async function create() {
    setBusy(true);
    setNote("");
    try {
      const { token } = await send<{ token: string }>("POST", "/families/me/invites");
      setLink(`${location.origin}/rejoindre/${token}`);
    } catch {
      setNote("Le lien n'a pas pu être créé. Réessayez.");
    }
    setBusy(false);
  }

  async function share() {
    const text = `Je t'invite sur Harmony pour organiser la vie de ${child} entre nos deux maisons.`;
    if (navigator.share) {
      try {
        await navigator.share({ title: "Harmony", text, url: link });
      } catch {
        /* closed by the parent */
      }
    } else {
      await navigator.clipboard.writeText(link);
      setNote("Lien copié. Collez-le dans un SMS ou sur WhatsApp.");
    }
  }

  return (
    <section aria-labelledby="invite" className="card overflow-hidden md:col-span-2">
      <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="flex items-start gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-full bg-sky text-side-b">
            <Icon name="family" />
          </span>
          <div>
            <h2 id="invite" className="text-lg font-bold">
              Invitez l'autre parent
            </h2>
            <p className="text-muted">
              Un lien à envoyer par SMS ou WhatsApp. Pas de mot de passe à créer.
            </p>
          </div>
        </div>
        {!link ? (
          <button
            type="button"
            onClick={create}
            disabled={busy}
            className="btn btn-primary shrink-0"
          >
            {busy ? "Création…" : "Créer le lien"}
          </button>
        ) : (
          <button type="button" onClick={share} className="btn btn-primary shrink-0">
            Partager le lien <Icon name="arrow" className="size-5" />
          </button>
        )}
      </div>
      {link && (
        <div className="mx-5 mb-5 sm:mx-6">
          <label htmlFor="invite-link" className="text-sm font-bold">
            Lien d'invitation (valable 7 jours, un seul usage)
          </label>
          <input
            id="invite-link"
            readOnly
            value={link}
            onFocus={(e) => e.target.select()}
            className="mt-1.5 min-h-11 w-full rounded-2xl border border-line bg-bg px-4 text-sm"
          />
        </div>
      )}
      {note && (
        <p role="status" className="mx-5 mb-5 text-sm font-semibold text-brand sm:mx-6">
          {note}
        </p>
      )}
      <Meadow className="w-full" />
    </section>
  );
}

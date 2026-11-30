"use client";
// One thread between the two parents. Append-only, live through server-sent events.
import { dayBucket, fmtTime, localDay, todayLocal } from "@harmony/domain";
import { type FormEvent, useCallback, useEffect, useRef, useState } from "react";
import AppShell from "@/components/AppShell";
import { Icon } from "@/components/art";
import { SIDE_STYLE } from "@/components/TodayCard";
import { api, send } from "@/lib/api";
import { useRefresh } from "@/lib/changes";
import { type FamilyData, otherParent } from "@/lib/session";
import type { Message } from "@/lib/types";

export default function Messages() {
  return <AppShell>{(data) => <Thread data={data} />}</AppShell>;
}

function Thread({ data }: { data: FamilyData }) {
  const { names } = data;
  const [messages, setMessages] = useState<Message[]>([]);
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const end = useRef<HTMLLIElement>(null);

  const add = useCallback(
    (rows: Message[]) =>
      setMessages((prev) => {
        const seen = new Set(prev.map((m) => m.id));
        return [...prev, ...rows.filter((m) => !seen.has(m.id))].sort((a, b) =>
          a.createdAt.localeCompare(b.createdAt),
        );
      }),
    [],
  );

  // The latest 200, then live. Coming back to the tab catches up on anything missed.
  const load = useCallback(() => api<Message[]>("/messages?limit=200").then(add, () => {}), [add]);
  useRefresh(load, 60_000);
  useEffect(() => {
    const stream = new EventSource("/api/messages/stream");
    stream.onmessage = (e) => add([JSON.parse(e.data) as Message]);
    return () => stream.close();
  }, [add]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: scroll down each time a message arrives
  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [messages.length]);

  async function post(e: FormEvent) {
    e.preventDefault();
    const text = body.trim();
    if (!text) return;
    setSending(true);
    setError("");
    try {
      add([await send<Message>("POST", "/messages", { body: text })]);
      setBody("");
    } catch {
      setError("Le message n'est pas parti. Réessayez.");
    }
    setSending(false);
  }

  const other = otherParent(data);
  const today = todayLocal();
  let lastDay = "";

  return (
    <main className="mx-auto max-w-3xl px-4 sm:px-6">
      <section aria-labelledby="thread" className="card flex flex-col overflow-hidden">
        <div className="border-b border-line px-5 py-4 sm:px-6">
          <h1 id="thread" className="font-display text-2xl font-medium">
            Messages
          </h1>
          <p className="text-sm text-muted">
            Entre {names.A} et {names.B}. Chaque message est daté et ne peut plus être modifié ni
            supprimé.
          </p>
        </div>

        <ol
          aria-live="polite"
          aria-label="Fil de messages"
          className="flex max-h-[60dvh] min-h-64 flex-col gap-2 overflow-y-auto px-4 py-4 sm:px-6"
        >
          {messages.length === 0 && (
            <li className="m-auto max-w-xs text-center text-muted">
              Pas encore de message. Un horaire, un oubli de doudou, un rendez-vous : écrivez-le
              ici, tout reste au même endroit.
            </li>
          )}
          {messages.map((m) => {
            const day = localDay(m.createdAt);
            const sep = day !== lastDay ? dayBucket(day, today) : null;
            lastDay = day;
            const side = m.author?.side ?? null;
            const mine = side === data.me.side;
            return (
              <li key={m.id} className="contents">
                {sep && (
                  <span className="my-2 self-center rounded-full bg-bg px-3 py-1 text-xs font-bold text-muted first-letter:uppercase">
                    {sep}
                  </span>
                )}
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-2.5 ${mine ? "self-end rounded-br-md" : "self-start rounded-bl-md"} ${side ? SIDE_STYLE[side].soft : "bg-bg"}`}
                >
                  <p className="text-[15px] break-words whitespace-pre-wrap">{m.body}</p>
                  <p className="mt-1 text-xs text-muted">
                    {m.author?.displayName ?? "Ancien membre"} · {fmtTime(m.createdAt)}
                  </p>
                </div>
              </li>
            );
          })}
          <li ref={end} aria-hidden="true" className="h-0" />
        </ol>

        {data.readOnly ? (
          <p className="border-t border-line bg-bg p-4 text-center text-sm text-muted">
            Lecture seule : abonnez-vous depuis les réglages pour écrire à nouveau.
          </p>
        ) : (
          <form onSubmit={post} className="border-t border-line bg-white p-3 sm:p-4">
            {error && (
              <p role="alert" className="mb-2 text-sm font-semibold text-side-a">
                {error}
              </p>
            )}
            <div className="flex items-end gap-2">
              <label htmlFor="body" className="sr-only">
                Votre message
              </label>
              <textarea
                id="body"
                rows={1}
                maxLength={5000}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    e.currentTarget.form?.requestSubmit();
                  }
                }}
                placeholder={
                  other
                    ? `Écrire à ${other.displayName}…`
                    : "L'autre parent lira ce message quand il vous aura rejoint."
                }
                className="max-h-40 min-h-12 flex-1 resize-y rounded-3xl border-[2.5px] border-ink bg-white px-4 py-3 text-[15px] outline-none focus:shadow-[3px_3px_0_var(--color-ink)]"
              />
              <button
                type="submit"
                disabled={sending || !body.trim()}
                aria-label="Envoyer"
                className="btn btn-primary !min-h-12 !w-12 !px-0 disabled:opacity-50"
              >
                <Icon name="send" className="size-5" />
              </button>
            </div>
            <p className="mt-2 text-center text-xs text-muted">
              Entrée pour envoyer · Maj + Entrée pour aller à la ligne
            </p>
          </form>
        )}
      </section>
    </main>
  );
}

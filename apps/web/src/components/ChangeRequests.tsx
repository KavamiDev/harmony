"use client";
// Pending custody changes: the other parent accepts or declines, the proposer can withdraw.
import {
  addDays,
  custodyRange,
  describeChange,
  fmtWhen,
  mondayOf,
  todayLocal,
} from "@harmony/domain";
import { useState } from "react";
import { send } from "@/lib/api";
import { forText } from "@/lib/changes";
import { type FamilyData, otherParent } from "@/lib/session";
import type { Change } from "@/lib/types";
import { Icon } from "./art";
import { SIDE_STYLE } from "./TodayCard";

export default function ChangeRequests({
  data,
  pending,
  onChange,
}: {
  data: FamilyData;
  pending: Change[];
  onChange: () => void;
}) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");
  if (pending.length === 0) return null;
  const other = otherParent(data);

  async function act(id: string, action: "accept" | "decline" | "cancel") {
    setBusy(id);
    setError("");
    try {
      await send("POST", `/custody/changes/${id}/${action}`);
    } catch {
      setError("L'action n'a pas abouti. Rechargez la page et réessayez.");
    }
    setBusy(null);
    onChange();
  }

  return (
    <section
      aria-labelledby="requests"
      className="card overflow-hidden border-2 border-sun/60 md:col-span-2 lg:col-span-full"
    >
      <div className="p-5 sm:p-6">
        <h2 id="requests" className="flex items-center gap-2 text-lg font-bold">
          <span className="grid size-9 place-items-center rounded-full bg-butter text-[#9a7a12]">
            <Icon name="calendar" className="size-5" />
          </span>
          Changements à valider
        </h2>
        {error && (
          <p role="alert" className="mt-2 text-sm font-semibold text-side-a">
            {error}
          </p>
        )}
        <ul className="mt-3 space-y-3">
          {pending.map((c) => {
            const mine = c.proposedBy === data.me.userId;
            return (
              <li key={c.id} className="rounded-2xl bg-bg p-4">
                <p className="font-bold">
                  {c.side && (
                    <span
                      className={`mr-2 inline-block size-2.5 rounded-full align-middle ${SIDE_STYLE[c.side].dot}`}
                    />
                  )}
                  {describeChange(forText(c), data.names, data.child.firstName)}
                </p>
                {c.kind === "CYCLE" && c.cycle && c.anchor && (
                  <CyclePreview cycle={c.cycle} anchor={c.anchor} />
                )}
                {c.note && (
                  <p className="mt-1 text-sm whitespace-pre-line text-muted">« {c.note} »</p>
                )}
                <p className="mt-1 text-xs text-muted">
                  Proposé par {mine ? "vous" : (other?.displayName ?? "un parent")} ·{" "}
                  {fmtWhen(c.createdAt)}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {mine ? (
                    <>
                      <span className="self-center text-sm text-muted">
                        En attente de la réponse de {other?.displayName ?? "l'autre parent"}.
                      </span>
                      {!data.readOnly && (
                        <button
                          type="button"
                          disabled={busy === c.id}
                          onClick={() => act(c.id, "cancel")}
                          className="btn btn-soft !min-h-10 text-sm"
                        >
                          Annuler la demande
                        </button>
                      )}
                    </>
                  ) : data.readOnly ? (
                    <span className="text-sm text-muted">
                      Lecture seule : abonnez-vous pour répondre.
                    </span>
                  ) : (
                    <>
                      <button
                        type="button"
                        disabled={busy === c.id}
                        onClick={() => act(c.id, "accept")}
                        className="btn btn-primary !min-h-10 text-sm"
                      >
                        <Icon name="check" className="size-4" />
                        Accepter
                      </button>
                      <button
                        type="button"
                        disabled={busy === c.id}
                        onClick={() => act(c.id, "decline")}
                        className="btn btn-soft !min-h-10 text-sm"
                      >
                        Refuser
                      </button>
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

/** The proposed rhythm on the next two weeks, so the other parent sees what they accept. */
function CyclePreview({ cycle, anchor }: { cycle: string; anchor: string }) {
  const monday = mondayOf(todayLocal());
  const days = custodyRange({ cycle, anchor }, monday, addDays(monday, 13));
  return (
    <figure className="mt-2 max-w-sm space-y-1" aria-label="Aperçu du rythme proposé">
      {[0, 7].map((o) => (
        <div key={o} className="grid grid-cols-7 gap-1">
          {days.slice(o, o + 7).map((d) => (
            <span
              key={d.date}
              className={`rounded-md py-1 text-center text-[11px] font-bold ${SIDE_STYLE[d.side].soft} ${SIDE_STYLE[d.side].text}`}
            >
              {Number(d.date.slice(8))}
            </span>
          ))}
        </div>
      ))}
    </figure>
  );
}

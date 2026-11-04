"use client";
// "Give the address to the school": a note to copy, share or open in the parent's mail app.
import { addressMessage, RECIPIENTS, type Recipient } from "@harmony/domain";
import { useState } from "react";
import { type FamilyData, otherParent } from "@/lib/session";
import { Icon } from "./art";
import { copyText } from "./ui";

export default function AddressKit({ data }: { data: FamilyData }) {
  const [open, setOpen] = useState(false);
  const [to, setTo] = useState<Recipient>("school");
  const [copied, setCopied] = useState(false);
  const other = otherParent(data);
  const parents = [data.me.displayName, ...(other ? [other.displayName] : [])];
  const msg = addressMessage(to, {
    child: data.child.firstName,
    address: data.child.address,
    parents,
    signer: data.me.displayName,
  });
  const full = `${msg.subject}\n\n${msg.body}`;

  if (!open)
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="btn btn-soft mt-3 w-full !min-h-11 text-sm"
      >
        <Icon name="school" className="size-5" />
        Donner l'adresse à l'école, au médecin…
      </button>
    );

  async function share() {
    try {
      await navigator.share({ title: msg.subject, text: msg.body });
    } catch {
      /* closed by the parent */
    }
  }

  return (
    <div className="mt-3 space-y-3 rounded-2xl bg-mint/60 p-4">
      <fieldset className="flex flex-wrap gap-2">
        <legend className="sr-only">À qui ?</legend>
        {(Object.keys(RECIPIENTS) as Recipient[]).map((r) => (
          <button
            type="button"
            key={r}
            onClick={() => setTo(r)}
            aria-pressed={to === r}
            className={`rounded-full px-3 py-1.5 text-sm font-bold ${to === r ? "bg-brand text-white" : "bg-white text-muted hover:text-ink"}`}
          >
            {RECIPIENTS[r].label}
          </button>
        ))}
      </fieldset>
      <label htmlFor="kit-text" className="sr-only">
        Message à envoyer
      </label>
      <textarea
        id="kit-text"
        readOnly
        rows={10}
        value={full}
        className="w-full rounded-2xl border border-line bg-white p-3 text-sm leading-relaxed"
      />
      <div className="flex flex-wrap gap-2">
        <a
          href={`mailto:?subject=${encodeURIComponent(msg.subject)}&body=${encodeURIComponent(msg.body)}`}
          className="btn btn-primary !min-h-11 text-sm"
        >
          <Icon name="mail" className="size-5" />
          Ouvrir dans ma messagerie
        </a>
        <button
          type="button"
          onClick={() => copyText(full, setCopied)}
          className="btn btn-soft !min-h-11 text-sm"
        >
          {copied ? "Copié ✓" : "Copier"}
        </button>
        {"share" in navigator && (
          <button type="button" onClick={share} className="btn btn-soft !min-h-11 text-sm">
            Partager
          </button>
        )}
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="ml-auto text-sm font-bold text-muted hover:text-ink"
        >
          Fermer
        </button>
      </div>
    </div>
  );
}

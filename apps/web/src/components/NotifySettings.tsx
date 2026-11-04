"use client";
// Which notification mails this parent receives.
import { useEffect, useState } from "react";
import { api } from "@/lib/api";

type Prefs = { mail: boolean; message: boolean; change: boolean };

const OPTIONS: { key: keyof Prefs; label: (child: string) => string }[] = [
  { key: "mail", label: (child) => `Un mail arrive pour ${child}` },
  { key: "message", label: () => "L'autre parent m'écrit (au plus un mail par demi-heure)" },
  { key: "change", label: () => "Un changement de garde attend ma réponse, ou a reçu une réponse" },
];

export default function NotifySettings({ child }: { child: string }) {
  const [prefs, setPrefs] = useState<Prefs | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api<Prefs>("/families/me/notifications").then(setPrefs, () =>
      setError("Réglages indisponibles."),
    );
  }, []);

  async function toggle(key: keyof Prefs, value: boolean) {
    setPrefs((p) => p && { ...p, [key]: value });
    setError("");
    try {
      setPrefs(
        await api<Prefs>("/families/me/notifications", { method: "PATCH", body: { [key]: value } }),
      );
    } catch {
      setPrefs((p) => p && { ...p, [key]: !value });
      setError("Le réglage n'a pas pu être enregistré.");
    }
  }

  return (
    <section aria-labelledby="notify" className="card p-5 sm:p-6">
      <h2 id="notify" className="text-lg font-bold">
        Me prévenir par mail quand…
      </h2>
      {prefs && (
        <ul className="mt-3 space-y-2">
          {OPTIONS.map((o) => (
            <li key={o.key}>
              <label className="flex cursor-pointer items-center gap-3 rounded-2xl bg-bg px-4 py-3">
                <input
                  type="checkbox"
                  checked={prefs[o.key]}
                  onChange={(e) => toggle(o.key, e.target.checked)}
                  className="size-5 shrink-0 accent-[var(--color-brand)]"
                />
                <span>{o.label(child)}</span>
              </label>
            </li>
          ))}
        </ul>
      )}
      {error && (
        <p role="alert" className="mt-2 text-sm font-semibold text-side-a">
          {error}
        </p>
      )}
      <p className="mt-2 text-xs text-muted">
        Les mails sont envoyés à l'adresse avec laquelle vous vous connectez.
      </p>
    </section>
  );
}

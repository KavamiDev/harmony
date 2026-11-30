"use client";
// First parent: name, child, custody cycle. Creates the family in one call.
import {
  addDays,
  custodyRange,
  mailLocalBase,
  mondayOf,
  PRESETS,
  todayLocal,
} from "@harmony/domain";
import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { Redirect } from "@/components/Redirect";
import { AuthShell, ErrorNote, Field, Loading } from "@/components/ui";
import { ApiError, send } from "@/lib/api";
import { MAIL_DOMAIN } from "@/lib/config";
import { useSession } from "@/lib/session";

type PresetId = keyof typeof PRESETS;
const dayLabel = (d: string) =>
  new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC", weekday: "narrow" }).format(
    Date.parse(`${d}T00:00:00Z`),
  );

export default function Welcome() {
  const { user, data, loading, reload } = useSession();
  const router = useRouter();
  const [name, setName] = useState("");
  const [childName, setChildName] = useState("");
  const [lastName, setLastName] = useState("");
  const [preset, setPreset] = useState<PresetId>("alternate");
  const [swap, setSwap] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (loading) return <Loading />;
  if (!user) return <Redirect to="/connexion" />;
  if (data) return <Redirect to="/app" />;

  const monday = mondayOf(todayLocal());
  const anchor = swap ? addDays(monday, -7) : monday; // shifting a 14-day cycle by a week swaps who starts
  const plan = { cycle: PRESETS[preset].cycle, anchor };
  const days = custodyRange(plan, monday, addDays(monday, 13));
  const local = mailLocalBase(childName, lastName);

  async function create(e: FormEvent) {
    e.preventDefault();
    if (!local)
      return setError(
        "Le prénom et le nom de l'enfant doivent contenir au moins deux lettres chacun.",
      );
    setBusy(true);
    setError("");
    try {
      await send("POST", "/families", {
        displayName: name.trim(),
        childFirstName: childName.trim(),
        childLastName: lastName.trim(),
        cycle: plan.cycle,
        anchor: plan.anchor,
      });
    } catch (err) {
      if (!(err instanceof ApiError && err.status === 409)) {
        setBusy(false);
        return setError("La création n'a pas abouti. Réessayez dans un instant.");
      }
      // 409: already in a family, open it.
    }
    await reload();
    router.replace("/app");
  }

  return (
    <AuthShell wide>
      <p className="eyebrow">Première étape</p>
      <h1 className="mt-2 font-display text-3xl font-medium">Créons votre espace famille</h1>
      <p className="mt-2 mb-6 text-muted">Deux minutes, et vous pourrez inviter l'autre parent.</p>

      <form onSubmit={create} className="space-y-6">
        <Field
          label="Votre prénom"
          name="name"
          autoComplete="given-name"
          required
          maxLength={40}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Camille"
        />
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field
              label="Prénom de votre enfant"
              name="child"
              required
              maxLength={40}
              value={childName}
              onChange={(e) => setChildName(e.target.value)}
              placeholder="Léa"
            />
            <Field
              label="Son nom de famille"
              name="lastName"
              required
              maxLength={40}
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              placeholder="Martin"
            />
          </div>
          <p className="rounded-2xl bg-peach/50 px-4 py-3 text-sm">
            Son adresse :{" "}
            <b>
              {local ?? "prenom.nom"}@{MAIL_DOMAIN}
            </b>
            <span className="block text-muted">
              Le nom ne sert qu'à former cette adresse. Si elle est déjà prise, un chiffre s'ajoute
              ({local ?? "prenom.nom"}2).
            </span>
          </p>
        </div>

        <fieldset className="space-y-3">
          <legend className="text-sm font-bold">Le rythme de garde</legend>
          <div className="grid grid-cols-2 gap-2">
            {(Object.keys(PRESETS) as PresetId[]).map((id) => (
              <label
                key={id}
                className={`cursor-pointer rounded-2xl border-2 px-3 py-2.5 text-sm font-bold transition ${preset === id ? "border-ink bg-sun shadow-[2px_2px_0_var(--color-ink)]" : "border-line bg-bg hover:border-leaf"}`}
              >
                <input
                  type="radio"
                  name="preset"
                  value={id}
                  checked={preset === id}
                  onChange={() => setPreset(id)}
                  className="sr-only"
                />
                {PRESETS[id].label}
              </label>
            ))}
          </div>

          <div className="rounded-2xl bg-bg p-3">
            <p className="mb-2 text-sm text-muted">
              Ces deux semaines, {childName.trim() || "votre enfant"} sera :
            </p>
            {[0, 7].map((start) => (
              <div key={start} className="mb-1.5 grid grid-cols-7 gap-1">
                {days.slice(start, start + 7).map((d) => (
                  <span
                    key={d.date}
                    className={`rounded-lg py-1.5 text-center text-xs font-bold ${d.side === "A" ? "bg-side-a-soft text-side-a" : "bg-side-b-soft text-side-b"}`}
                  >
                    {dayLabel(d.date)}
                  </span>
                ))}
              </div>
            ))}
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-sm">
              <span className="flex gap-3 text-muted">
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2.5 rounded-full bg-side-a" />
                  Chez vous
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2.5 rounded-full bg-side-b" />
                  Chez l'autre parent
                </span>
              </span>
              <button
                type="button"
                onClick={() => setSwap((s) => !s)}
                className="font-bold text-brand hover:underline"
              >
                Inverser les semaines
              </button>
            </div>
          </div>
        </fieldset>

        <ErrorNote>{error}</ErrorNote>
        <button type="submit" disabled={busy} className="btn btn-primary w-full">
          {busy ? "Création…" : "Créer notre espace"}
        </button>
      </form>
    </AuthShell>
  );
}

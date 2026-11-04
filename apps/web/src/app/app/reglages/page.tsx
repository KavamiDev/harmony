"use client";
// Subscription, the child's address, notifications, calendar link, the family, and the account.
import { daysLeft } from "@harmony/domain";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import AddressKit from "@/components/AddressKit";
import AppShell from "@/components/AppShell";
import { Icon } from "@/components/art";
import CalendarFeed from "@/components/CalendarFeed";
import NotifySettings from "@/components/NotifySettings";
import { PayButton } from "@/components/PlanBanner";
import { SIDE_STYLE } from "@/components/TodayCard";
import { ErrorNote } from "@/components/ui";
import { api } from "@/lib/api";
import { PRICE_EUR } from "@/lib/config";
import { type FamilyData, otherParent, useSession } from "@/lib/session";

const longDate = (iso: string) =>
  new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric" }).format(
    new Date(iso),
  );

export default function Settings() {
  return <AppShell>{(data) => <SettingsContent data={data} />}</AppShell>;
}

function SettingsContent({ data }: { data: FamilyData }) {
  const { members, child, plan } = data;
  const { signOut } = useSession();
  return (
    <main className="mx-auto grid max-w-3xl gap-5 px-4 sm:px-6">
      <h1 className="font-display text-3xl font-medium">Réglages</h1>

      <section aria-labelledby="plan" className="card p-5 sm:p-6">
        <h2 id="plan" className="text-lg font-bold">
          Abonnement
        </h2>
        {plan === "active" && data.paidUntil && (
          <p className="mt-2 text-muted">
            Abonnement actif jusqu'au <b className="text-ink">{longDate(data.paidUntil)}</b>,
            renouvelé automatiquement. {PRICE_EUR} € par an pour toute la famille.
          </p>
        )}
        {plan === "trialing" && (
          <p className="mt-2 text-muted">
            Essai gratuit jusqu'au <b className="text-ink">{longDate(data.trialEndsAt)}</b> (encore{" "}
            {daysLeft(data.trialEndsAt, Date.now())} jours). Ensuite {PRICE_EUR} € par an, les deux
            parents inclus.
          </p>
        )}
        {plan === "expired" && (
          <p className="mt-2 text-muted">
            L'essai est terminé : Harmony est en lecture seule. Un abonnement suffit pour vous deux.
          </p>
        )}
        {plan !== "active" && <PayButton data={data} className="mt-4" />}
        {plan === "active" && data.portalUrl && (
          <a href={data.portalUrl} className="btn btn-soft mt-4">
            Gérer l'abonnement
          </a>
        )}
        <p className="mt-3 text-xs text-muted">
          Paiement sécurisé par Stripe. Un seul des deux parents paie.
        </p>
      </section>

      <section aria-labelledby="address" className="card p-5 sm:p-6">
        <h2 id="address" className="text-lg font-bold">
          Adresse de {child.firstName}
        </h2>
        <p className="mt-2 font-bold">{child.address}</p>
        <p className="mt-1 text-sm text-muted">
          Les pièces jointes autorisées (PDF, images, Word, Excel, texte, 10 Mo maximum) sont
          rangées dans Documents.
        </p>
        <AddressKit data={data} />
      </section>

      <NotifySettings child={child.firstName} />

      <CalendarFeed child={child.firstName} />

      <section aria-labelledby="family" className="card p-5 sm:p-6">
        <h2 id="family" className="text-lg font-bold">
          Famille
        </h2>
        <ul className="mt-3 space-y-2">
          {members.map((m) => (
            <li key={m.side} className="flex items-center gap-2">
              <span className={`size-3 rounded-full ${SIDE_STYLE[m.side].dot}`} />
              <b>{m.displayName}</b>
              {m.side === data.me.side && <span className="text-sm text-muted">(vous)</span>}
            </li>
          ))}
        </ul>
        {members.length < 2 && (
          <p className="mt-2 text-sm text-muted">Invitez l'autre parent depuis l'accueil.</p>
        )}
      </section>

      <section aria-labelledby="privacy" className="card p-5 sm:p-6">
        <h2 id="privacy" className="text-lg font-bold">
          Données et compte
        </h2>
        <p className="mt-3">
          <Link href="/confidentialite" className="font-bold text-brand hover:underline">
            Politique de confidentialité
          </Link>
        </p>
        <button type="button" onClick={signOut} className="btn btn-soft mt-4">
          <Icon name="arrow" className="size-5 rotate-180" />
          Se déconnecter
        </button>
        <DeleteAccount data={data} />
      </section>
    </main>
  );
}

/** For good, after a second confirmation that says what goes away. */
function DeleteAccount({ data }: { data: FamilyData }) {
  const { reload } = useSession();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const other = otherParent(data);

  async function remove() {
    setBusy(true);
    setError("");
    try {
      await api("/auth/me", { method: "DELETE" });
      await reload();
      router.replace("/");
    } catch {
      setBusy(false);
      setError("La suppression n'a pas abouti. Réessayez.");
    }
  }

  if (!open)
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mt-6 block text-sm font-bold text-side-a hover:underline"
      >
        Supprimer mon compte
      </button>
    );

  return (
    <div className="mt-6 space-y-3 rounded-2xl bg-side-a-soft p-4">
      <p className="font-bold">Supprimer votre compte ?</p>
      <p className="text-sm">
        {other
          ? `Votre compte est effacé tout de suite. L'espace de ${data.child.firstName} reste à ${other.displayName}, avec vos messages et documents communs. Les demandes de garde en attente sont annulées.`
          : `Vous êtes le seul parent : l'espace de ${data.child.firstName} est supprimé avec vous, ses mails, messages, documents et rendez-vous compris. C'est définitif.`}
      </p>
      <ErrorNote>{error}</ErrorNote>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={remove}
          disabled={busy}
          className="btn !min-h-11 bg-side-a text-sm text-white"
        >
          {busy ? "Suppression…" : "Oui, supprimer mon compte"}
        </button>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="btn btn-soft !min-h-11 text-sm"
        >
          Annuler
        </button>
      </div>
    </div>
  );
}

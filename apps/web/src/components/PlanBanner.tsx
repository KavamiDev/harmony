// Trial countdown (last days) and read-only notice once the trial is over.
import { daysLeft } from "@harmony/domain";
import Link from "next/link";
import { PRICE_EUR } from "@/lib/config";
import type { FamilyData } from "@/lib/session";

export function PayButton({ data, className = "" }: { data: FamilyData; className?: string }) {
  if (!data.paymentUrl)
    return (
      <span className={`btn btn-soft opacity-60 ${className}`} aria-disabled="true">
        Paiement bientôt disponible
      </span>
    );
  return (
    <a href={data.paymentUrl} className={`btn btn-primary ${className}`}>
      S'abonner · {PRICE_EUR} € / an
    </a>
  );
}

export default function PlanBanner({ data }: { data: FamilyData }) {
  if (data.plan === "active") return null;
  if (data.plan === "trialing") {
    const left = daysLeft(data.trialEndsAt, Date.now());
    if (left > 5) return null;
    return (
      <div className="mx-auto mb-4 max-w-5xl px-4 sm:px-6">
        <p className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-butter px-4 py-3 text-sm font-semibold text-[#7a5f0c]">
          <span>
            Essai gratuit : plus que {left} jour{left > 1 ? "s" : ""}. {PRICE_EUR} € par an pour
            toute la famille.
          </span>
          <Link href="/app/reglages" className="font-bold underline">
            Voir l'abonnement
          </Link>
        </p>
      </div>
    );
  }
  return (
    <div className="mx-auto mb-4 max-w-5xl px-4 sm:px-6">
      <div
        role="status"
        className="flex flex-col gap-3 rounded-2xl bg-side-a-soft px-4 py-4 sm:flex-row sm:items-center sm:justify-between"
      >
        <p className="text-sm text-ink">
          <b>Votre essai est terminé : Harmony est en lecture seule.</b> Tout reste consultable, et
          les mails de {data.child.firstName} continuent d'arriver.
        </p>
        <PayButton data={data} className="shrink-0" />
      </div>
    </div>
  );
}

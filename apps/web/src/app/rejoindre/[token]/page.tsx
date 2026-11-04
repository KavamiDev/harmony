"use client";
// Second parent: opens the shared link, signs in with a code, joins the family.
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { type FormEvent, useEffect, useState } from "react";
import CodeLogin from "@/components/CodeLogin";
import { AuthShell, ErrorNote, Field, Loading } from "@/components/ui";
import { ApiError, api, send } from "@/lib/api";
import { useSession } from "@/lib/session";

type Preview = { inviter: string | null; child: string | null; status: string };

const STATUS_TEXT: Record<string, string> = {
  invalid: "Ce lien d'invitation n'existe pas. Vérifiez qu'il a été copié en entier.",
  used: "Ce lien a déjà servi. Demandez-en un nouveau à l'autre parent.",
  expired: "Ce lien a expiré (il est valable 7 jours). Demandez-en un nouveau.",
  full: "Cette famille compte déjà deux parents.",
};

export default function Join() {
  const { token } = useParams<{ token: string }>();
  const { user, data, loading, reload } = useSession();
  const router = useRouter();
  const [preview, setPreview] = useState<Preview | null>(null);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    api<Preview>(`/invites/${encodeURIComponent(token)}`).then(setPreview, () =>
      setPreview({ inviter: null, child: null, status: "invalid" }),
    );
  }, [token]);

  if (loading || !preview) return <Loading />;

  async function join(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await send("POST", `/invites/${encodeURIComponent(token)}/accept`, {
        displayName: name.trim(),
      });
      await reload();
      router.replace("/app");
    } catch (err) {
      setBusy(false);
      setError(
        err instanceof ApiError && err.status === 409
          ? "Ce lien a déjà servi, ou la famille est complète."
          : "Impossible de rejoindre la famille avec ce lien.",
      );
    }
  }

  const child = preview.child ?? "votre enfant";

  return (
    <AuthShell>
      {preview.status !== "ok" ? (
        <>
          <h1 className="font-display text-3xl font-medium">Lien d'invitation</h1>
          <p className="mt-3 text-muted">{STATUS_TEXT[preview.status] ?? STATUS_TEXT.invalid}</p>
          <Link href="/" className="btn btn-soft mt-6">
            Découvrir Harmony
          </Link>
        </>
      ) : (
        <>
          <p className="eyebrow">Invitation</p>
          <h1 className="mt-2 font-display text-3xl leading-tight font-medium">
            {preview.inviter} vous invite sur Harmony pour{" "}
            <span className="text-brand">{child}</span>
          </h1>
          <p className="mt-2 mb-6 text-muted">
            Calendrier de garde, mails de l'école et documents de {child}, partagés entre vos deux
            maisons.
          </p>

          {!user && <CodeLogin submitLabel="Rejoindre avec mon adresse mail" />}

          {user && data && (
            <div className="space-y-4">
              <p className="rounded-2xl bg-bg px-4 py-3 text-muted">
                Vous faites déjà partie d'une famille sur Harmony avec ce compte.
              </p>
              <Link href="/app" className="btn btn-primary w-full">
                Ouvrir mon espace
              </Link>
            </div>
          )}

          {user && !data && (
            <form onSubmit={join} className="space-y-4">
              <Field
                label="Votre prénom"
                name="name"
                autoComplete="given-name"
                required
                maxLength={40}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Alex"
                hint={`Il sera affiché à ${preview.inviter}.`}
              />
              <ErrorNote>{error}</ErrorNote>
              <button type="submit" disabled={busy} className="btn btn-primary w-full">
                {busy ? "Un instant…" : "Rejoindre la famille"}
              </button>
            </form>
          )}
        </>
      )}
    </AuthShell>
  );
}

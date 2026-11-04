"use client";
// Passwordless sign-in: email, then the 6-digit code received by mail.
import { type FormEvent, useState } from "react";
import { ApiError, send } from "@/lib/api";
import { useSession } from "@/lib/session";
import { ErrorNote, Field } from "./ui";

export default function CodeLogin({ submitLabel = "Recevoir mon code" }: { submitLabel?: string }) {
  const { reload } = useSession();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"email" | "code">("email");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function sendCode(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await send("POST", "/auth/code", { email: email.trim() });
      setStep("code");
    } catch (err) {
      setError(
        err instanceof ApiError && err.status === 429
          ? "Trop de demandes. Réessayez dans une minute."
          : "Impossible d'envoyer le code. Vérifiez l'adresse et réessayez dans une minute.",
      );
    }
    setBusy(false);
  }

  async function verify(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await send("POST", "/auth/verify", { email: email.trim(), code: code.replace(/\s/g, "") });
      await reload(); // the page redirects once the session is there
    } catch {
      setError("Ce code ne fonctionne pas. Vérifiez-le ou demandez-en un nouveau.");
      setBusy(false);
    }
  }

  if (step === "email")
    return (
      <form onSubmit={sendCode} className="space-y-4">
        <Field
          label="Votre adresse mail"
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="prenom@exemple.fr"
        />
        <ErrorNote>{error}</ErrorNote>
        <button type="submit" disabled={busy} className="btn btn-primary w-full">
          {busy ? "Envoi…" : submitLabel}
        </button>
        <p className="text-center text-sm text-muted">
          Pas de mot de passe : on vous envoie un code à 6 chiffres.
        </p>
      </form>
    );

  return (
    <form onSubmit={verify} className="space-y-4">
      <p className="text-muted">
        Code envoyé à <b className="text-ink">{email}</b>.
      </p>
      <Field
        label="Code reçu par mail"
        name="code"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9 ]{6,7}"
        maxLength={7}
        required
        autoFocus
        value={code}
        onChange={(e) => setCode(e.target.value)}
        placeholder="123456"
        className="tracking-[0.4em]"
      />
      <ErrorNote>{error}</ErrorNote>
      <button type="submit" disabled={busy} className="btn btn-primary w-full">
        {busy ? "Vérification…" : "Me connecter"}
      </button>
      <button
        type="button"
        onClick={() => {
          setStep("email");
          setCode("");
          setError("");
        }}
        className="w-full text-sm font-semibold text-muted hover:text-ink"
      >
        Changer d'adresse
      </button>
    </form>
  );
}

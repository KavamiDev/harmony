import Link from "next/link";
import type { InputHTMLAttributes, ReactNode } from "react";
import { Logo, Meadow } from "./art";

/** Centered sticker card on the cream background, used by login, join and welcome. */
export function AuthShell({ children, wide = false }: { children: ReactNode; wide?: boolean }) {
  return (
    <div className="flex min-h-dvh flex-col items-center px-4 py-6">
      <Link href="/" aria-label="Harmony, accueil" className="mb-6 self-start sm:self-center">
        <Logo />
      </Link>
      <main className={`card w-full overflow-hidden ${wide ? "max-w-lg" : "max-w-md"}`}>
        <div className="p-6 sm:p-8">{children}</div>
        <Meadow className="w-full" />
      </main>
    </div>
  );
}

export function Field({
  label,
  hint,
  className = "",
  ...input
}: { label: string; hint?: ReactNode } & InputHTMLAttributes<HTMLInputElement>) {
  const id = input.id ?? input.name;
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-bold">
        {label}
      </label>
      <input
        id={id}
        {...input}
        className={`min-h-12 w-full rounded-2xl border-[2.5px] border-ink bg-white px-4 text-base outline-none transition focus:bg-butter/40 focus:shadow-[3px_3px_0_var(--color-ink)] ${className}`}
      />
      {hint && <p className="text-sm text-muted">{hint}</p>}
    </div>
  );
}

export function ErrorNote({ children }: { children: ReactNode }) {
  return children ? (
    <p
      role="alert"
      className="rounded-2xl border-[2.5px] border-side-a bg-side-a-soft px-4 py-3 text-sm font-semibold text-side-a"
    >
      {children}
    </p>
  ) : null;
}

export function Loading() {
  return (
    <div className="grid min-h-dvh place-items-center text-muted" role="status">
      Chargement…
    </div>
  );
}

/** Copies a text, says so for two seconds. */
export async function copyText(text: string, done: (copied: boolean) => void) {
  await navigator.clipboard.writeText(text);
  done(true);
  setTimeout(() => done(false), 2000);
}

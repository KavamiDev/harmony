"use client";
// Signed-in layout: header, page, and navigation (bottom bar on phones, top on desktop).
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { type FamilyData, useSession } from "@/lib/session";
import { Icon, Logo } from "./art";
import PlanBanner from "./PlanBanner";
import { Redirect } from "./Redirect";
import { SIDE_STYLE } from "./TodayCard";
import { Loading } from "./ui";

const NAV = [
  { to: "/app", label: "Accueil", icon: "home" },
  { to: "/app/calendrier", label: "Calendrier", icon: "calendar" },
  { to: "/app/mails", label: "Mails", icon: "mail" },
  { to: "/app/messages", label: "Messages", icon: "chat" },
  { to: "/app/documents", label: "Documents", icon: "folder" },
] as const;

/** Renders the page only for a signed-in parent with a family. */
export default function AppShell({ children }: { children: (data: FamilyData) => ReactNode }) {
  const { user, data, loading, signOut } = useSession();
  const path = usePathname();
  if (loading) return <Loading />;
  if (!user) return <Redirect to="/connexion" />;
  if (!data) return <Redirect to="/bienvenue" />;

  const active = (to: string) => path === to;

  return (
    <div className="min-h-dvh pb-28 md:pb-12">
      <header className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-4 sm:px-6">
        <Logo />
        <nav aria-label="Application" className="hidden items-center gap-1.5 md:flex">
          {NAV.map((n) => (
            <Link
              key={n.to}
              href={n.to}
              aria-current={active(n.to) ? "page" : undefined}
              className={`flex items-center gap-1.5 rounded-full border-[2.5px] border-ink px-3 py-1.5 font-display text-sm font-medium transition ${active(n.to) ? "-rotate-2 bg-sun shadow-[2px_2px_0_var(--color-ink)]" : "bg-white hover:bg-butter"}`}
            >
              <Icon name={n.icon} className="size-5" />
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-1">
          <Link
            href="/app/reglages"
            aria-label="Réglages"
            className="inline-flex items-center gap-2 rounded-full border-[2.5px] border-ink bg-white px-3 py-1.5 font-display text-sm font-medium hover:bg-butter"
          >
            <span className={`size-2.5 rounded-full ${SIDE_STYLE[data.me.side].dot}`} />
            {data.me.displayName}
            <Icon name="settings" className="size-4 text-muted" />
          </Link>
          <button
            type="button"
            onClick={signOut}
            className="rounded-full px-3 py-1.5 font-display text-sm font-medium text-muted hover:bg-white hover:text-ink"
          >
            Déconnexion
          </button>
        </div>
      </header>

      <PlanBanner data={data} />
      {children(data)}

      <nav
        aria-label="Application"
        className="fixed inset-x-0 bottom-0 z-10 border-t-[3px] border-ink bg-white/95 px-2 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur md:hidden"
      >
        <ul className="mx-auto grid max-w-lg grid-cols-5">
          {NAV.map((n) => (
            <li key={n.to}>
              <Link
                href={n.to}
                aria-current={active(n.to) ? "page" : undefined}
                className={`flex flex-col items-center gap-0.5 rounded-2xl py-1.5 font-display text-xs font-medium ${active(n.to) ? "text-ink" : "text-muted"}`}
              >
                <span
                  className={`grid h-8 w-12 place-items-center rounded-full border-[2.5px] ${active(n.to) ? "-rotate-3 border-ink bg-sun" : "border-transparent"}`}
                >
                  <Icon name={n.icon} className="size-5" />
                </span>
                {n.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}

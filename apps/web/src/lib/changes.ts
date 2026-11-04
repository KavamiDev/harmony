"use client";
// Custody change proposals for the family. Refreshed on focus and every 30 seconds.
import type { Override } from "@harmony/domain";
import { useCallback, useEffect, useState } from "react";
import { api } from "./api";
import { type FamilyData, useSession } from "./session";
import type { Change } from "./types";

export function useCustodyChanges(data: FamilyData) {
  const { reload: reloadFamily } = useSession();
  const [changes, setChanges] = useState<Change[]>([]);
  const plan = data.child.custody;

  const load = useCallback(async () => {
    const rows = await api<Change[]>("/custody/changes").catch(() => null);
    if (!rows) return;
    setChanges(rows);
    // An accepted rhythm the page does not show yet: the plan itself changed.
    const latest = rows.find((c) => c.kind === "CYCLE" && c.status === "ACCEPTED");
    if (latest && (latest.cycle !== plan.cycle || latest.anchor !== plan.anchor)) reloadFamily();
  }, [plan.cycle, plan.anchor, reloadFamily]);

  useRefresh(load);

  const overrides: Override[] = changes
    .filter((c) => c.kind === "OVERRIDE" && c.status === "ACCEPTED")
    .map((c) => ({
      start_date: c.startDate as string,
      end_date: c.endDate as string,
      side: c.side as string,
      decided_at: c.decidedAt,
    }));
  const pending = changes.filter((c) => c.status === "PENDING");
  return { changes, overrides, pending, reload: load };
}

/** Runs `load` now, when the tab comes back into view, and every 30 seconds. */
export function useRefresh(load: () => unknown, everyMs = 30_000) {
  useEffect(() => {
    load();
    const onFocus = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", onFocus);
    const timer = setInterval(onFocus, everyMs);
    return () => {
      document.removeEventListener("visibilitychange", onFocus);
      clearInterval(timer);
    };
  }, [load, everyMs]);
}

/** A change in the shape the domain's sentences expect. */
export const forText = (c: Change) => ({
  kind: c.kind.toLowerCase(),
  start_date: c.startDate,
  end_date: c.endDate,
  side: c.side,
  cycle: c.cycle,
  handover_time: c.handoverTime,
});

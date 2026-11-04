"use client";
// The signed-in parent and their family, loaded once and shared by every page.
import { canWrite, type Side } from "@harmony/domain";
import { createContext, type ReactNode, useCallback, useContext, useEffect, useState } from "react";
import { ApiError, api, send } from "./api";
import type { Family } from "./types";

export interface FamilyData extends Family {
  readOnly: boolean; // trial over and not paid: the API refuses writes too
  names: Record<Side, string>;
}

interface Ctx {
  user: { id: string; email: string } | null;
  data: FamilyData | null;
  loading: boolean;
  reload: () => Promise<void>;
  signOut: () => Promise<void>;
}

const SessionContext = createContext<Ctx>({
  user: null,
  data: null,
  loading: true,
  reload: async () => {},
  signOut: async () => {},
});

/** 401 and 404 are answers ("not signed in", "no family yet"), not failures. */
const orNull = <T,>(promise: Promise<T>) =>
  promise.catch((error) => {
    if (error instanceof ApiError && (error.status === 401 || error.status === 404)) return null;
    throw error;
  });

export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Ctx["user"]>(null);
  const [data, setData] = useState<FamilyData | null>(null);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    const me = await orNull(api<{ id: string; email: string }>("/auth/me"));
    const family = me ? await orNull(api<Family>("/families/me")) : null;
    setUser(me);
    setData(
      family && {
        ...family,
        readOnly: !canWrite(family.plan),
        names: {
          A: family.members.find((m) => m.side === "A")?.displayName ?? "Parent A",
          B: family.members.find((m) => m.side === "B")?.displayName ?? "l'autre parent",
        },
      },
    );
    setLoading(false);
  }, []);

  const signOut = useCallback(async () => {
    await send("POST", "/auth/logout").catch(() => {});
    await reload();
  }, [reload]);

  useEffect(() => {
    reload();
  }, [reload]);

  return (
    <SessionContext.Provider value={{ user, data, loading, reload, signOut }}>
      {children}
    </SessionContext.Provider>
  );
}

export const useSession = () => useContext(SessionContext);

/** The other parent, once they have joined. */
export const otherParent = (data: FamilyData) =>
  data.members.find((m) => m.side !== data.me.side) ?? null;

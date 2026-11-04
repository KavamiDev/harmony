"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Loading } from "./ui";

/** Client-side redirect, shown as the loading screen meanwhile. */
export function Redirect({ to }: { to: string }) {
  const router = useRouter();
  useEffect(() => router.replace(to), [router, to]);
  return <Loading />;
}

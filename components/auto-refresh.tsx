"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Re-runs the server component data fetch on an interval (pauses while the tab is hidden). */
export function AutoRefresh({ ms = 10000 }: { ms?: number }) {
  const router = useRouter();
  useEffect(() => {
    const t = setInterval(() => { if (document.visibilityState === "visible") router.refresh(); }, ms);
    return () => clearInterval(t);
  }, [router, ms]);
  return null;
}

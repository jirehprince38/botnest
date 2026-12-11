"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { Button, type ButtonProps } from "@/components/ui/button";
import { callApi } from "@/lib/client";

/** A button that calls a backend endpoint, then refreshes the page data. All permission checks happen server-side. */
export function ApiButton({ url, method = "POST", payload, label, confirm, variant = "secondary", size = "sm", redirectTo, icon }: {
  url: string; method?: string; payload?: unknown; label: string; confirm?: string; redirectTo?: string; icon?: React.ReactNode;
} & Pick<ButtonProps, "variant" | "size">) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function run() {
    if (confirm && !window.confirm(confirm)) return;
    setBusy(true);
    try {
      await callApi(url, method, payload);
      if (redirectTo) router.push(redirectTo);
      router.refresh();
    } catch (e: any) {
      window.alert(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Button type="button" variant={variant} size={size} onClick={run} disabled={busy}>
      {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : icon}
      {label}
    </Button>
  );
}

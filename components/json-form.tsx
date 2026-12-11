"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label, Select, Textarea } from "@/components/ui/form";
import { callApi } from "@/lib/client";

export type Field = {
  name: string; label: string;
  type?: "text" | "number" | "password" | "email" | "textarea" | "select" | "checkbox";
  options?: { value: string; label: string }[];
  defaultValue?: string | number | boolean;
  placeholder?: string; hint?: string; required?: boolean; rows?: number; allowEmpty?: boolean; autoComplete?: string;
};

export function JsonForm({ action, method = "POST", fields, submit, redirectTo, reset, columns = 1 }: {
  action: string; method?: string; fields: Field[]; submit: string; redirectTo?: string; reset?: boolean; columns?: 1 | 2;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok?: string; error?: string }>({});
  const [creds, setCreds] = useState<{ nodeId: string; secret: string } | null>(null);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const body: Record<string, unknown> = {};
    for (const f of fields) {
      if (f.type === "checkbox") { body[f.name] = fd.get(f.name) === "on"; continue; }
      const v = fd.get(f.name);
      if (v === null) continue;
      if (f.type === "number") { if (v !== "") body[f.name] = Number(v); }
      else if (v === "" && !f.required && !f.allowEmpty) continue;
      else body[f.name] = String(v);
    }
    setBusy(true); setMsg({}); setCreds(null);
    try {
      const d = await callApi(action, method, body);
      if (d.credentials) setCreds(d.credentials);
      if (redirectTo) { router.push(redirectTo.replace("{id}", d.id ?? "")); router.refresh(); return; }
      setMsg({ ok: d.message || "Saved" });
      if (reset) form.reset();
      router.refresh();
    } catch (err: any) {
      setMsg({ error: err.message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className={columns === 2 ? "grid gap-4 sm:grid-cols-2" : "space-y-4"}>
        {fields.map((f) => (
          <div key={f.name} className={f.type === "textarea" ? "sm:col-span-full space-y-1.5" : "space-y-1.5"}>
            {f.type === "checkbox" ? (
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" name={f.name} defaultChecked={!!f.defaultValue} className="h-4 w-4 rounded border-input accent-[hsl(var(--primary))]" /> {f.label}
              </label>
            ) : (
              <>
                <Label htmlFor={f.name}>{f.label}</Label>
                {f.type === "textarea" ? (
                  <Textarea id={f.name} name={f.name} rows={f.rows ?? 6} defaultValue={String(f.defaultValue ?? "")} placeholder={f.placeholder} spellCheck={false} />
                ) : f.type === "select" ? (
                  <Select id={f.name} name={f.name} defaultValue={String(f.defaultValue ?? "")} required={f.required}>
                    {f.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </Select>
                ) : (
                  <Input id={f.name} name={f.name} type={f.type ?? "text"} defaultValue={f.defaultValue as string | number | undefined} placeholder={f.placeholder} required={f.required} autoComplete={f.autoComplete} />
                )}
              </>
            )}
            {f.hint && <p className="text-xs text-muted-foreground">{f.hint}</p>}
          </div>
        ))}
      </div>
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={busy}>{busy && <Loader2 className="h-4 w-4 animate-spin" />}{submit}</Button>
        {msg.ok && <span className="text-sm text-success">{msg.ok}</span>}
        {msg.error && <span className="text-sm text-destructive">{msg.error}</span>}
      </div>
      {creds && (
        <div className="rounded-md border border-warning/40 bg-warning/10 p-4 text-sm">
          <p className="mb-2 font-medium">Save these now. The secret is shown once and only its hash is stored.</p>
          <pre className="overflow-x-auto rounded bg-background p-3 text-xs">{`BOTNEST_API_URL=${typeof window !== "undefined" ? window.location.origin : ""}\nBOTNEST_NODE_ID=${creds.nodeId}\nBOTNEST_NODE_SECRET=${creds.secret}`}</pre>
        </div>
      )}
    </form>
  );
}

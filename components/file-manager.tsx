"use client";
import { useCallback, useEffect, useState } from "react";
import { FilePlus, FileText, Loader2, Save, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/form";
import { callApi } from "@/lib/client";
import { cn } from "@/lib/utils";

type F = { path: string; size: number };

export function FileManager({ botId }: { botId: string }) {
  const base = `/api/bots/${botId}/files`;
  const [files, setFiles] = useState<F[]>([]);
  const [sel, setSel] = useState<string | null>(null);
  const [content, setContent] = useState("");
  const [dirty, setDirty] = useState(false);
  const [msg, setMsg] = useState<{ ok?: string; error?: string }>({});
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try { setFiles((await callApi<{ files: F[] }>(base, "GET")).files); } catch (e: any) { setMsg({ error: e.message }); }
  }, [base]);
  useEffect(() => { load(); setSel(null); }, [load]);

  async function open(p: string) {
    if (dirty && !window.confirm("Discard unsaved changes?")) return;
    try {
      const d = await callApi<{ content: string }>(`${base}?path=${encodeURIComponent(p)}`, "GET");
      setSel(p); setContent(d.content); setDirty(false); setMsg({});
    } catch (e: any) { setMsg({ error: e.message }); }
  }
  async function save(path = sel, text = content) {
    if (!path) return;
    setBusy(true);
    try { const d = await callApi(base, "PUT", { path, content: text }); setDirty(false); setMsg({ ok: d.message }); await load(); }
    catch (e: any) { setMsg({ error: e.message }); }
    finally { setBusy(false); }
  }
  async function create() {
    const p = window.prompt("New file path (e.g. commands/ping.js)");
    if (!p) return;
    await save(p, "");
    open(p);
  }
  async function remove() {
    if (!sel || !window.confirm(`Delete ${sel}?`)) return;
    try { await callApi(`${base}?path=${encodeURIComponent(sel)}`, "DELETE"); setSel(null); setContent(""); await load(); }
    catch (e: any) { setMsg({ error: e.message }); }
  }

  return (
    <div className="grid overflow-hidden rounded-lg border bg-card md:grid-cols-[16rem_1fr]">
      <div className="border-b md:border-b-0 md:border-r">
        <div className="flex items-center justify-between border-b px-3 py-2.5 text-xs text-muted-foreground">
          Files <Button size="sm" variant="ghost" onClick={create}><FilePlus className="h-3.5 w-3.5" /> New</Button>
        </div>
        <ul className="max-h-[28rem] overflow-y-auto p-1.5">
          {files.map((f) => (
            <li key={f.path}>
              <button onClick={() => open(f.path)} className={cn("flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm hover:bg-accent", sel === f.path && "bg-primary/15")}>
                <FileText className="h-3.5 w-3.5 shrink-0 text-muted-foreground" /><span className="truncate">{f.path}</span>
              </button>
            </li>
          ))}
          {files.length === 0 && <li className="p-3 text-xs text-muted-foreground">No files yet.</li>}
        </ul>
      </div>
      <div className="flex min-h-[20rem] flex-col">
        {sel ? (
          <>
            <div className="flex items-center justify-between gap-2 border-b px-4 py-2.5">
              <span className="truncate text-sm font-medium">{sel}{dirty && " *"}</span>
              <div className="flex gap-2">
                <Button size="sm" variant="destructive" onClick={remove}><Trash2 className="h-3.5 w-3.5" /> Delete</Button>
                <Button size="sm" onClick={() => save()} disabled={busy || !dirty}>{busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />} Save</Button>
              </div>
            </div>
            <Textarea value={content} onChange={(e) => { setContent(e.target.value); setDirty(true); }} className="h-[24rem] flex-1 resize-none rounded-none border-0 focus-visible:ring-0" />
          </>
        ) : (
          <div className="flex flex-1 items-center justify-center p-8 text-sm text-muted-foreground">Select a file to edit it.</div>
        )}
        <div className="border-t px-4 py-2 text-xs">
          {msg.error ? <span className="text-destructive">{msg.error}</span> : <span className="text-muted-foreground">{msg.ok ?? "Changes apply the next time the bot starts."}</span>}
        </div>
      </div>
    </div>
  );
}

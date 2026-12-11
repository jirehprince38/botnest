"use client";
import { useEffect, useRef, useState } from "react";
import { Trash2 } from "lucide-react";
import { StatusBadge } from "@/components/ui/badge";
import { BotControls } from "@/components/bot-controls";
import { Button } from "@/components/ui/button";

type Line = { id: number; ts: string; stream: string; line: string };
const ANSI = /\x1b\[[0-9;]*[A-Za-z]/g;

export function Console({ botId, initialStatus }: { botId: string; initialStatus: string }) {
  const [lines, setLines] = useState<Line[]>([]);
  const [status, setStatus] = useState(initialStatus);
  const [usage, setUsage] = useState({ cpu: 0, mem: 0, limit: 0 });
  const [auto, setAuto] = useState(true);
  const [error, setError] = useState("");
  const after = useRef(0);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    after.current = 0;
    setLines([]);
    async function poll() {
      try {
        const r = await fetch(`/api/bots/${botId}/console?after=${after.current}`, { cache: "no-store" });
        if (r.status === 401) { window.location.href = "/login"; return; }
        const d = await r.json();
        if (!r.ok) throw new Error(d.error);
        if (d.logs.length) {
          after.current = d.logs[d.logs.length - 1].id;
          setLines((p) => [...p, ...d.logs].slice(-1000));
        }
        setStatus(d.status);
        setUsage({ cpu: d.cpuPercent, mem: d.memoryUsageMb, limit: d.memoryLimitMb });
        setError("");
      } catch (e: any) { setError(e.message); }
      if (!stopped) timer = setTimeout(poll, 1500);
    }
    poll();
    return () => { stopped = true; clearTimeout(timer); };
  }, [botId]);

  useEffect(() => {
    if (auto && box.current) box.current.scrollTop = box.current.scrollHeight;
  }, [lines, auto]);

  const color = (s: string) => (s === "stderr" ? "text-destructive" : s === "system" ? "text-primary" : "text-foreground");

  return (
    <div className="overflow-hidden rounded-lg border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3">
        <div className="flex items-center gap-3 text-sm">
          <StatusBadge status={status} />
          <span className="text-muted-foreground">CPU {usage.cpu.toFixed(1)}%</span>
          <span className="text-muted-foreground">RAM {usage.mem.toFixed(0)}{usage.limit ? ` / ${usage.limit}` : ""} MB</span>
        </div>
        <div className="flex items-center gap-2">
          <BotControls botId={botId} status={status} />
          <Button size="sm" variant="ghost" onClick={() => setLines([])} title="Clear view"><Trash2 className="h-3.5 w-3.5" /></Button>
        </div>
      </div>
      <div
        ref={box}
        onScroll={(e) => { const el = e.currentTarget; setAuto(el.scrollHeight - el.scrollTop - el.clientHeight < 40); }}
        className="h-[28rem] overflow-y-auto bg-[hsl(222_30%_4%)] p-4 font-mono text-xs leading-relaxed"
      >
        {lines.length === 0 && <div className="text-muted-foreground">No output yet. Start the bot to see logs here.</div>}
        {lines.map((l) => (
          <div key={l.id} className="whitespace-pre-wrap break-all">
            <span className="select-none text-muted-foreground">[{new Date(l.ts).toLocaleTimeString([], { hour12: false })}] </span>
            <span className={color(l.stream)}>{l.line.replace(ANSI, "")}</span>
          </div>
        ))}
      </div>
      <div className="flex items-center justify-between border-t px-4 py-2 text-xs text-muted-foreground">
        <label className="flex items-center gap-2"><input type="checkbox" checked={auto} onChange={(e) => setAuto(e.target.checked)} className="accent-[hsl(var(--primary))]" /> Auto-scroll</label>
        <span>{error ? <span className="text-destructive">{error}</span> : "Live - refreshing every 1.5s"}</span>
      </div>
    </div>
  );
}

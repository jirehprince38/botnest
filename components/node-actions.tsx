"use client";
import { useState } from "react";
import { Activity, KeyRound, RotateCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { ApiButton } from "./api-button";
import { Button } from "./ui/button";
import { Select, Label } from "./ui/form";
import { callApi } from "@/lib/client";

export function NodeActions({ nodeId, mode }: { nodeId: string; mode: string }) {
  const router = useRouter();
  const [policy, setPolicy] = useState<"keep" | "stop">("keep");
  const [health, setHealth] = useState<string>("");
  const [creds, setCreds] = useState<{ nodeId: string; secret: string } | null>(null);

  async function check() {
    try {
      const h = await callApi(`/api/admin/nodes/${nodeId}/health`, "GET");
      setHealth(`${h.agentConnected ? "Agent connected" : "Agent NOT connected"} - last heartbeat ${h.heartbeatAgeSeconds ?? "never"}${h.heartbeatAgeSeconds != null ? "s ago" : ""}, v${h.agentVersion ?? "?"}, ${h.pendingCommands} pending / ${h.failedCommands24h} failed commands (24h)`);
    } catch (e: any) { setHealth(e.message); }
  }
  async function rotate() {
    if (!window.confirm("Rotate the secret? The agent stops working until you update its .env.")) return;
    try { const d = await callApi(`/api/admin/nodes/${nodeId}/agent`, "POST", { action: "rotate-secret" }); setCreds(d.credentials); router.refresh(); }
    catch (e: any) { window.alert(e.message); }
  }
  const modeUrl = `/api/admin/nodes/${nodeId}/mode`;

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <Label>When disabling or entering maintenance, existing bots on this node should…</Label>
        <Select value={policy} onChange={(e) => setPolicy(e.target.value as "keep" | "stop")} className="max-w-sm">
          <option value="keep">Keep running (no new deployments or starts)</option>
          <option value="stop">Be stopped (data is never deleted)</option>
        </Select>
        <div className="flex flex-wrap gap-2 pt-1">
          {mode !== "ACTIVE" && <ApiButton url={modeUrl} payload={{ mode: "ACTIVE" }} label="Enable node" variant="success" />}
          {mode !== "MAINTENANCE" && <ApiButton url={modeUrl} payload={{ mode: "MAINTENANCE", existingBots: policy }} label="Maintenance mode" />}
          {mode !== "DISABLED" && <ApiButton url={modeUrl} payload={{ mode: "DISABLED", existingBots: policy }} label="Disable node" variant="destructive" confirm="Disable this node? New deployments will be blocked." />}
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="secondary" onClick={check}><Activity className="h-3.5 w-3.5" /> Check agent health</Button>
        <ApiButton url={`/api/admin/nodes/${nodeId}/agent`} payload={{ action: "restart" }} label="Restart agent" icon={<RotateCw className="h-3.5 w-3.5" />} confirm="Restart the node agent? Running bots are not affected." />
        <Button size="sm" variant="secondary" onClick={rotate}><KeyRound className="h-3.5 w-3.5" /> Rotate secret</Button>
        <ApiButton url={`/api/admin/nodes/${nodeId}`} method="DELETE" label="Delete node" variant="destructive" redirectTo="/admin/nodes" confirm="Delete this node? This only works when it hosts no bots." />
      </div>
      {health && <p className="text-sm text-muted-foreground">{health}</p>}
      {creds && (
        <pre className="overflow-x-auto rounded-md border border-warning/40 bg-warning/10 p-3 text-xs">{`BOTNEST_NODE_ID=${creds.nodeId}\nBOTNEST_NODE_SECRET=${creds.secret}`}</pre>
      )}
    </div>
  );
}

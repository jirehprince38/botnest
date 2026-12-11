"use client";
import { Play, RotateCw, Square } from "lucide-react";
import { ApiButton } from "./api-button";

export function BotControls({ botId, status }: { botId: string; status: string }) {
  const active = status === "RUNNING" || status === "STARTING";
  const locked = status === "DELETING";
  const url = `/api/bots/${botId}/action`;
  return (
    <div className="flex gap-1.5">
      {!active && !locked && <ApiButton url={url} payload={{ action: "start" }} label="Start" variant="success" icon={<Play className="h-3.5 w-3.5" />} />}
      {active && <ApiButton url={url} payload={{ action: "restart" }} label="Restart" icon={<RotateCw className="h-3.5 w-3.5" />} />}
      {(active || status === "STOPPING") && <ApiButton url={url} payload={{ action: "stop" }} label="Stop" variant="destructive" icon={<Square className="h-3.5 w-3.5" />} />}
    </div>
  );
}

import type { NodeMode } from "@prisma/client";

export const AGENT_TIMEOUT_MS = 20_000;
export type NodeStatus = "ONLINE" | "OFFLINE" | "MAINTENANCE" | "DISABLED";

export const agentConnected = (n: { lastHeartbeatAt: Date | null }) =>
  !!n.lastHeartbeatAt && Date.now() - n.lastHeartbeatAt.getTime() < AGENT_TIMEOUT_MS;

export function nodeStatus(n: { mode: NodeMode; lastHeartbeatAt: Date | null }): NodeStatus {
  if (n.mode === "DISABLED") return "DISABLED";
  if (n.mode === "MAINTENANCE") return "MAINTENANCE";
  return agentConnected(n) ? "ONLINE" : "OFFLINE";
}

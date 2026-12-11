import { z } from "zod";
import { authenticateNode, HEARTBEAT_MS } from "@/lib/agent-auth";
import { body, clientIp, route } from "@/lib/api";
import { prisma } from "@/lib/db";
import { audit } from "@/lib/audit";
import { RUNTIMES } from "@/lib/bots";

const schema = z.object({
  version: z.string().max(32),
  hostname: z.string().max(100),
  platform: z.string().max(100),
  cpus: z.number().int().min(1),
  ramMb: z.number().int().min(1),
  diskGb: z.number().min(0),
  dockerVersion: z.string().max(50),
});

export const POST = route(async (req) => {
  const node = await authenticateNode(req);
  const info = await body(req, schema);
  await prisma.node.update({
    where: { id: node.id },
    data: { agentVersion: info.version, agentInfo: info, lastHeartbeatAt: new Date() },
  });
  await audit({ action: "node.agent_registered", targetType: "node", targetId: node.id, metadata: { hostname: info.hostname, version: info.version }, ip: clientIp(req) });
  return { ok: true, name: node.name, intervalMs: HEARTBEAT_MS, allowedImages: Object.values(RUNTIMES).map((r) => r.image) };
});

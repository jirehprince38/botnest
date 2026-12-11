import { apiAdmin } from "@/lib/auth";
import { Ctx, HttpError, route } from "@/lib/api";
import { prisma } from "@/lib/db";
import { agentConnected, nodeStatus } from "@/lib/nodes";

export const dynamic = "force-dynamic";

export const GET = route<Ctx>(async (_req, { params }) => {
  await apiAdmin();
  const node = await prisma.node.findUnique({ where: { id: params.id } });
  if (!node) throw new HttpError(404, "Node not found");
  const since = new Date(Date.now() - 24 * 3600_000);
  const [pending, failed] = await Promise.all([
    prisma.nodeCommand.count({ where: { nodeId: node.id, status: { in: ["PENDING", "DELIVERED"] } } }),
    prisma.nodeCommand.count({ where: { nodeId: node.id, status: "FAILED", createdAt: { gte: since } } }),
  ]);
  return {
    status: nodeStatus(node),
    agentConnected: agentConnected(node),
    lastHeartbeatAt: node.lastHeartbeatAt,
    heartbeatAgeSeconds: node.lastHeartbeatAt ? Math.round((Date.now() - node.lastHeartbeatAt.getTime()) / 1000) : null,
    agentVersion: node.agentVersion,
    pendingCommands: pending,
    failedCommands24h: failed,
  };
});

import { z } from "zod";
import { apiAdmin } from "@/lib/auth";
import { body, clientIp, Ctx, HttpError, route } from "@/lib/api";
import { prisma } from "@/lib/db";
import { queueStopIfRunning } from "@/lib/bots";
import { audit } from "@/lib/audit";

const schema = z.object({
  mode: z.enum(["ACTIVE", "MAINTENANCE", "DISABLED"]),
  existingBots: z.enum(["keep", "stop"]).default("keep"),
});

/**
 * Node state lives in the database and is enforced by the backend:
 * createBot() and botAction() both reject non-ACTIVE nodes, regardless of what the UI shows.
 * Bot data is never deleted here.
 */
export const POST = route<Ctx>(async (req, { params }) => {
  const admin = await apiAdmin();
  const { mode, existingBots } = await body(req, schema);
  const node = await prisma.node.findUnique({ where: { id: params.id } });
  if (!node) throw new HttpError(404, "Node not found");
  await prisma.node.update({ where: { id: node.id }, data: { mode } });

  let stopped = 0;
  if (mode !== "ACTIVE" && existingBots === "stop") {
    const bots = await prisma.botInstance.findMany({ where: { nodeId: node.id, status: { in: ["RUNNING", "STARTING"] } } });
    for (const b of bots) if (await queueStopIfRunning(b)) stopped++;
  }
  await audit({ userId: admin.id, action: "node.mode", targetType: "node", targetId: node.id, metadata: { from: node.mode, to: mode, existingBots, stopped }, ip: clientIp(req) });
  return { ok: true, message: `Node is now ${mode.toLowerCase()}${stopped ? `; stopping ${stopped} bot(s)` : mode !== "ACTIVE" ? "; existing bots keep running" : ""}` };
});

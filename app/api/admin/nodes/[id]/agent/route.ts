import { z } from "zod";
import { apiAdmin } from "@/lib/auth";
import { body, clientIp, Ctx, HttpError, route } from "@/lib/api";
import { prisma } from "@/lib/db";
import { randomToken, sha256 } from "@/lib/crypto";
import { agentConnected } from "@/lib/nodes";
import { audit } from "@/lib/audit";

const schema = z.object({ action: z.enum(["restart", "rotate-secret"]) });

export const POST = route<Ctx>(async (req, { params }) => {
  const admin = await apiAdmin();
  const { action } = await body(req, schema);
  const node = await prisma.node.findUnique({ where: { id: params.id } });
  if (!node) throw new HttpError(404, "Node not found");

  if (action === "restart") {
    if (!agentConnected(node)) throw new HttpError(409, "Agent is offline; restart it on the VPS (systemctl restart botnest-agent)");
    await prisma.nodeCommand.create({ data: { nodeId: node.id, type: "AGENT_RESTART" } });
    await audit({ userId: admin.id, action: "node.agent_restart", targetType: "node", targetId: node.id, ip: clientIp(req) });
    return { ok: true, message: "Restart queued. The agent exits and systemd/Docker brings it back within seconds." };
  }

  const secret = `bn_${randomToken(32)}`;
  await prisma.nodeCredential.update({ where: { nodeId: node.id }, data: { secretHash: sha256(secret), secretPrefix: secret.slice(0, 8), rotatedAt: new Date() } });
  await audit({ userId: admin.id, action: "node.secret_rotated", targetType: "node", targetId: node.id, ip: clientIp(req) });
  return { ok: true, message: "Secret rotated. The old secret no longer works - update the agent's .env.", credentials: { nodeId: node.id, secret } };
});

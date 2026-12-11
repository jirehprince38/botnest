import { clientIp, HttpError } from "./api";
import { prisma } from "./db";
import { safeEqual, sha256 } from "./crypto";
import { rateLimit } from "./rate-limit";

export const BOT_ID_RE = /^[a-z0-9]{20,32}$/;
export const HEARTBEAT_MS = Math.min(Math.max(parseInt(process.env.AGENT_HEARTBEAT_MS ?? "4000", 10) || 4000, 1000), 30000);

/**
 * Authenticates a node agent: `X-Node-Id` + `Authorization: Bearer <secret>`.
 * Only a SHA-256 hash of the secret is stored; comparison is constant-time.
 */
export async function authenticateNode(req: Request) {
  const ip = clientIp(req);
  await rateLimit(`agent-ip:${ip}`, 1200, 60);
  const nodeId = req.headers.get("x-node-id") ?? "";
  const auth = req.headers.get("authorization") ?? "";
  const secret = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!nodeId || !secret || nodeId.length > 40) throw new HttpError(401, "Unauthorized");

  const cred = await prisma.nodeCredential.findUnique({ where: { nodeId }, include: { node: true } });
  if (!cred || !safeEqual(cred.secretHash, sha256(secret))) {
    await rateLimit(`agent-fail:${ip}`, 10, 300); // brute-force guard
    throw new HttpError(401, "Unauthorized");
  }
  await rateLimit(`agent:${nodeId}`, 300, 60);
  return cred.node;
}

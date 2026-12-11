import { apiAdmin } from "@/lib/auth";
import { body, clientIp, HttpError, route } from "@/lib/api";
import { nodeSchema } from "@/lib/validators";
import { prisma } from "@/lib/db";
import { randomToken, sha256 } from "@/lib/crypto";
import { audit } from "@/lib/audit";

export const POST = route(async (req) => {
  const admin = await apiAdmin();
  const data = await body(req, nodeSchema);
  const secret = `bn_${randomToken(32)}`;
  try {
    const node = await prisma.node.create({
      data: { ...data, credential: { create: { secretHash: sha256(secret), secretPrefix: secret.slice(0, 8) } } },
    });
    await audit({ userId: admin.id, action: "node.create", targetType: "node", targetId: node.id, metadata: { name: node.name }, ip: clientIp(req) });
    // The secret is shown exactly once; only its hash is stored.
    return { ok: true, id: node.id, message: "Node created. Copy the credentials now - the secret cannot be shown again.", credentials: { nodeId: node.id, secret } };
  } catch (e) {
    if ((e as { code?: string }).code === "P2002") throw new HttpError(409, "A node with that name already exists");
    throw e;
  }
});

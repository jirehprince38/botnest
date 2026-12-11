import { z } from "zod";
import { apiAdmin } from "@/lib/auth";
import { body, clientIp, Ctx, HttpError, route } from "@/lib/api";
import { prisma } from "@/lib/db";
import { queueStopIfRunning } from "@/lib/bots";
import { audit } from "@/lib/audit";

const schema = z.object({
  status: z.enum(["ACTIVE", "SUSPENDED"]).optional(),
  maxBots: z.number().int().min(0).max(1000).optional(),
  maxMemoryMb: z.number().int().min(0).max(1_000_000).optional(),
});

export const PATCH = route<Ctx>(async (req, { params }) => {
  const admin = await apiAdmin();
  const data = await body(req, schema);
  if (params.id === admin.id && data.status === "SUSPENDED") throw new HttpError(400, "You cannot suspend your own account");
  const user = await prisma.user.findUnique({ where: { id: params.id } });
  if (!user) throw new HttpError(404, "User not found");
  await prisma.user.update({ where: { id: user.id }, data });

  if (data.status === "SUSPENDED") {
    await prisma.session.deleteMany({ where: { userId: user.id } });
    const bots = await prisma.botInstance.findMany({ where: { ownerId: user.id } });
    for (const b of bots) await queueStopIfRunning(b);
  }
  await audit({ userId: admin.id, action: "user.update", targetType: "user", targetId: user.id, metadata: data, ip: clientIp(req) });
  return { ok: true, message: "User updated" };
});

import { apiAdmin } from "@/lib/auth";
import { body, clientIp, Ctx, HttpError, route } from "@/lib/api";
import { nodeSchema } from "@/lib/validators";
import { prisma } from "@/lib/db";
import { audit } from "@/lib/audit";

export const PATCH = route<Ctx>(async (req, { params }) => {
  const admin = await apiAdmin();
  const data = await body(req, nodeSchema.partial());
  if (data.totalRamMb !== undefined) {
    const committed = (await prisma.botAllocation.aggregate({ where: { nodeId: params.id }, _sum: { memoryMb: true } }))._sum.memoryMb ?? 0;
    if (data.totalRamMb < committed) throw new HttpError(409, `Cannot go below the ${committed} MB already allocated to bots`);
  }
  try {
    await prisma.node.update({ where: { id: params.id }, data });
  } catch (e) {
    const code = (e as { code?: string }).code;
    if (code === "P2002") throw new HttpError(409, "A node with that name already exists");
    if (code === "P2025") throw new HttpError(404, "Node not found");
    throw e;
  }
  await audit({ userId: admin.id, action: "node.update", targetType: "node", targetId: params.id, metadata: data, ip: clientIp(req) });
  return { ok: true, message: "Node updated" };
});

export const DELETE = route<Ctx>(async (req, { params }) => {
  const admin = await apiAdmin();
  const bots = await prisma.botInstance.count({ where: { nodeId: params.id } });
  if (bots > 0) throw new HttpError(409, `This node still hosts ${bots} bot(s). Move or delete them first - bot data is never removed automatically.`);
  await prisma.node.delete({ where: { id: params.id } });
  await audit({ userId: admin.id, action: "node.delete", targetType: "node", targetId: params.id, ip: clientIp(req) });
  return { ok: true };
});

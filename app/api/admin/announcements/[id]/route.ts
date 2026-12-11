import { z } from "zod";
import { apiAdmin } from "@/lib/auth";
import { body, clientIp, Ctx, route } from "@/lib/api";
import { prisma } from "@/lib/db";
import { audit } from "@/lib/audit";

export const PATCH = route<Ctx>(async (req, { params }) => {
  const admin = await apiAdmin();
  const { active } = await body(req, z.object({ active: z.boolean() }));
  await prisma.announcement.update({ where: { id: params.id }, data: { active } });
  await audit({ userId: admin.id, action: "announcement.toggle", targetType: "announcement", targetId: params.id, metadata: { active }, ip: clientIp(req) });
  return { ok: true };
});

export const DELETE = route<Ctx>(async (req, { params }) => {
  const admin = await apiAdmin();
  await prisma.announcement.delete({ where: { id: params.id } });
  await audit({ userId: admin.id, action: "announcement.delete", targetType: "announcement", targetId: params.id, ip: clientIp(req) });
  return { ok: true };
});

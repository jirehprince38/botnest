import { z } from "zod";
import { apiAdmin } from "@/lib/auth";
import { body, clientIp, route } from "@/lib/api";
import { prisma } from "@/lib/db";
import { audit } from "@/lib/audit";

const schema = z.object({ title: z.string().trim().min(2).max(100), body: z.string().trim().min(2).max(1000), level: z.enum(["INFO", "WARNING", "CRITICAL"]) });

export const POST = route(async (req) => {
  const admin = await apiAdmin();
  const data = await body(req, schema);
  const a = await prisma.announcement.create({ data });
  await audit({ userId: admin.id, action: "announcement.create", targetType: "announcement", targetId: a.id, ip: clientIp(req) });
  return { ok: true, message: "Announcement published" };
});

import { apiAdmin } from "@/lib/auth";
import { body, clientIp, route } from "@/lib/api";
import { settingsSchema } from "@/lib/validators";
import { prisma } from "@/lib/db";
import { audit } from "@/lib/audit";

export const PUT = route(async (req) => {
  const admin = await apiAdmin();
  const data = await body(req, settingsSchema);
  await prisma.hostingSettings.upsert({ where: { id: 1 }, update: data, create: { id: 1, ...data } });
  await audit({ userId: admin.id, action: "settings.update", metadata: data, ip: clientIp(req) });
  return { ok: true, message: "Settings saved" };
});

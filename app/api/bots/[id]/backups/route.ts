import { z } from "zod";
import { apiUser } from "@/lib/auth";
import { body, clientIp, Ctx, HttpError, route } from "@/lib/api";
import { getOwnedBot } from "@/lib/bots";
import { prisma } from "@/lib/db";
import { audit } from "@/lib/audit";

const schema = z.object({ name: z.string().trim().min(1).max(60) });
const MAX_BACKUPS = 10;

export const POST = route<Ctx>(async (req, { params }) => {
  const user = await apiUser();
  const bot = await getOwnedBot(params.id, user);
  const { name } = await body(req, schema);
  if ((await prisma.backup.count({ where: { botId: bot.id } })) >= MAX_BACKUPS) throw new HttpError(403, `Backup limit reached (${MAX_BACKUPS}). Delete an old backup first.`);
  const files = await prisma.botFile.findMany({ where: { botId: bot.id }, select: { path: true, content: true, size: true } });
  const b = await prisma.backup.create({
    data: { botId: bot.id, name, sizeBytes: files.reduce((a, f) => a + f.size, 0), data: files.map((f) => ({ path: f.path, content: f.content })) },
  });
  await audit({ userId: user.id, action: "backup.create", targetType: "bot", targetId: bot.id, ip: clientIp(req) });
  return { ok: true, id: b.id, message: "Backup created" };
});

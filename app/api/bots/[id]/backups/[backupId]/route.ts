import { apiUser } from "@/lib/auth";
import { clientIp, HttpError, route } from "@/lib/api";
import { getOwnedBot } from "@/lib/bots";
import { prisma } from "@/lib/db";
import { audit } from "@/lib/audit";

type C = { params: { id: string; backupId: string } };

async function load(id: string, backupId: string) {
  const user = await apiUser();
  const bot = await getOwnedBot(id, user);
  const backup = await prisma.backup.findFirst({ where: { id: backupId, botId: bot.id } });
  if (!backup) throw new HttpError(404, "Backup not found");
  return { user, bot, backup };
}

/** Restore: replaces the bot's panel files with the snapshot. Restart the bot to apply. */
export const POST = route<C>(async (req, { params }) => {
  const { user, bot, backup } = await load(params.id, params.backupId);
  const files = (backup.data as { path: string; content: string }[]).map((f) => ({
    botId: bot.id, path: f.path, content: f.content, size: Buffer.byteLength(f.content),
  }));
  await prisma.$transaction([prisma.botFile.deleteMany({ where: { botId: bot.id } }), prisma.botFile.createMany({ data: files })]);
  await audit({ userId: user.id, action: "backup.restore", targetType: "bot", targetId: bot.id, ip: clientIp(req) });
  return { ok: true, message: "Backup restored. Restart the bot to apply." };
});

export const DELETE = route<C>(async (req, { params }) => {
  const { user, bot, backup } = await load(params.id, params.backupId);
  await prisma.backup.delete({ where: { id: backup.id } });
  await audit({ userId: user.id, action: "backup.delete", targetType: "bot", targetId: bot.id, ip: clientIp(req) });
  return { ok: true };
});

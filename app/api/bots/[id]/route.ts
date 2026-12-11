import { apiUser } from "@/lib/auth";
import { body, clientIp, Ctx, HttpError, route } from "@/lib/api";
import { botSettingsSchema, parseEnv } from "@/lib/validators";
import { deleteBot, encryptEnv, getOwnedBot } from "@/lib/bots";
import { prisma } from "@/lib/db";
import { audit } from "@/lib/audit";

export const PATCH = route<Ctx>(async (req, { params }) => {
  const user = await apiUser();
  const bot = await getOwnedBot(params.id, user);
  const data = await body(req, botSettingsSchema);
  const update: Record<string, unknown> = {};
  if (data.name) update.name = data.name;
  if (data.startupFile) update.startupFile = data.startupFile;
  if (data.env !== undefined) update.envEncrypted = encryptEnv(parseEnv(data.env));
  try {
    await prisma.botInstance.update({ where: { id: bot.id }, data: update });
  } catch (e) {
    if ((e as { code?: string }).code === "P2002") throw new HttpError(409, "You already have a bot with that name");
    throw e;
  }
  await audit({ userId: user.id, action: "bot.update", targetType: "bot", targetId: bot.id, metadata: { fields: Object.keys(update) }, ip: clientIp(req) });
  return { ok: true, message: "Saved. Restart the bot to apply changes." };
});

export const DELETE = route<Ctx>(async (req, { params }) => {
  const user = await apiUser();
  const force = req.nextUrl.searchParams.get("force") === "1";
  const r = await deleteBot(params.id, user, force);
  await audit({ userId: user.id, action: force ? "bot.force_delete" : "bot.delete", targetType: "bot", targetId: params.id, metadata: { name: r.bot.name }, ip: clientIp(req) });
  return { ok: true, deleted: r.deleted };
});

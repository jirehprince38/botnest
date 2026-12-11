import { z } from "zod";
import { apiUser } from "@/lib/auth";
import { body, clientIp, Ctx, HttpError, route } from "@/lib/api";
import { filePathSchema } from "@/lib/validators";
import { getOwnedBot, MAX_FILE_BYTES, MAX_FILES, MAX_TOTAL_BYTES } from "@/lib/bots";
import { prisma } from "@/lib/db";
import { audit } from "@/lib/audit";

const putSchema = z.object({ path: filePathSchema, content: z.string().max(MAX_FILE_BYTES) });

export const GET = route<Ctx>(async (req, { params }) => {
  const user = await apiUser();
  const bot = await getOwnedBot(params.id, user);
  const p = req.nextUrl.searchParams.get("path");
  if (p) {
    const f = await prisma.botFile.findUnique({ where: { botId_path: { botId: bot.id, path: filePathSchema.parse(p) } } });
    if (!f) throw new HttpError(404, "File not found");
    return { path: f.path, content: f.content };
  }
  return { files: await prisma.botFile.findMany({ where: { botId: bot.id }, select: { path: true, size: true }, orderBy: { path: "asc" } }) };
});

export const PUT = route<Ctx>(async (req, { params }) => {
  const user = await apiUser();
  const bot = await getOwnedBot(params.id, user);
  const { path, content } = await body(req, putSchema);
  if (content.includes("\0")) throw new HttpError(400, "Binary content is not supported");
  const size = Buffer.byteLength(content);
  if (size > MAX_FILE_BYTES) throw new HttpError(413, "File too large (max 512 KB)");
  const existing = await prisma.botFile.findMany({ where: { botId: bot.id }, select: { path: true, size: true } });
  const others = existing.filter((f) => f.path !== path);
  if (others.length >= MAX_FILES) throw new HttpError(403, `File limit reached (${MAX_FILES})`);
  if (others.reduce((a, f) => a + f.size, 0) + size > MAX_TOTAL_BYTES) throw new HttpError(403, "Storage limit reached (5 MB)");
  await prisma.botFile.upsert({
    where: { botId_path: { botId: bot.id, path } },
    update: { content, size },
    create: { botId: bot.id, path, content, size },
  });
  await audit({ userId: user.id, action: "file.save", targetType: "bot", targetId: bot.id, metadata: { path }, ip: clientIp(req) });
  return { ok: true, message: "Saved. Restart the bot to apply changes." };
});

export const DELETE = route<Ctx>(async (req, { params }) => {
  const user = await apiUser();
  const bot = await getOwnedBot(params.id, user);
  const path = filePathSchema.parse(req.nextUrl.searchParams.get("path") ?? "");
  await prisma.botFile.deleteMany({ where: { botId: bot.id, path } });
  await audit({ userId: user.id, action: "file.delete", targetType: "bot", targetId: bot.id, metadata: { path }, ip: clientIp(req) });
  return { ok: true };
});

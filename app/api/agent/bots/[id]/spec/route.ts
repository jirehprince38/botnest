import { authenticateNode, BOT_ID_RE } from "@/lib/agent-auth";
import { Ctx, HttpError, route } from "@/lib/api";
import { prisma } from "@/lib/db";
import { decrypt } from "@/lib/crypto";
import { RUNTIMES } from "@/lib/bots";

/**
 * Deployment spec for one bot. Only released to the node that owns the bot,
 * and only while a START/RESTART command for it is in flight - so a stolen node
 * secret can't be used to harvest every bot's environment variables.
 */
export const GET = route<Ctx>(async (req, { params }) => {
  const node = await authenticateNode(req);
  if (!BOT_ID_RE.test(params.id)) throw new HttpError(400, "Invalid bot id");
  const bot = await prisma.botInstance.findFirst({ where: { id: params.id, nodeId: node.id }, include: { allocation: true, files: true } });
  if (!bot || !bot.allocation) throw new HttpError(404, "Not found");
  const cmd = await prisma.nodeCommand.findFirst({ where: { botId: bot.id, nodeId: node.id, status: "DELIVERED", type: { in: ["START", "RESTART"] } } });
  if (!cmd) throw new HttpError(403, "No start command in flight for this bot");
  return {
    botId: bot.id,
    image: RUNTIMES[bot.runtime].image,
    memoryMb: bot.allocation.memoryMb,
    cpu: bot.allocation.cpuLimit,
    startupFile: bot.startupFile,
    env: bot.envEncrypted ? (JSON.parse(decrypt(bot.envEncrypted)) as Record<string, string>) : {},
    files: bot.files.map((f) => ({ path: f.path, content: f.content })),
  };
});

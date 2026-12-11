import type { BotInstance, CommandType, Prisma, Runtime, User } from "@prisma/client";
import { prisma } from "./db";
import { HttpError } from "./api";
import { getSettings } from "./settings";
import { agentConnected } from "./nodes";
import { encrypt } from "./crypto";

export const RUNTIMES: Record<Runtime, { label: string; image: string }> = {
  NODEJS_18: { label: "Node.js 18", image: "node:18-alpine" },
  NODEJS_20: { label: "Node.js 20 (LTS)", image: "node:20-alpine" },
  NODEJS_22: { label: "Node.js 22", image: "node:22-alpine" },
};

export const MAX_FILES = 100;
export const MAX_FILE_BYTES = 512 * 1024;
export const MAX_TOTAL_BYTES = 5 * 1024 * 1024;

const TEMPLATE_INDEX = `// Welcome to BOTNEST! Edit this file in the File Manager, then restart your bot.
console.log("Hello from BOTNEST - your bot is running.");
setInterval(() => console.log("[" + new Date().toISOString() + "] still alive"), 10000);
`;
const TEMPLATE_PKG = JSON.stringify(
  { name: "my-bot", version: "1.0.0", main: "index.js", scripts: { start: "node index.js" }, dependencies: {} },
  null,
  2
);

type Db = Prisma.TransactionClient | typeof prisma;

export const queueCommand = (db: Db, nodeId: string, type: CommandType, botId?: string) =>
  db.nodeCommand.create({ data: { nodeId, type, botId } });

export async function systemLog(db: Db, botId: string, line: string) {
  await db.botLog.create({ data: { botId, stream: "system", line } });
}

/** Ownership check. Returns 404 (not 403) so bot IDs cannot be probed. Admins may access any bot. */
export async function getOwnedBot(id: string, user: Pick<User, "id" | "role">) {
  const bot = await prisma.botInstance.findUnique({ where: { id }, include: { node: true, allocation: true, owner: true } });
  if (!bot || (bot.ownerId !== user.id && user.role !== "ADMIN")) throw new HttpError(404, "Bot not found");
  return bot;
}

export async function createBot(user: User, input: { name: string; nodeId: string; runtime: Runtime; memoryMb: number }) {
  const settings = await getSettings();
  if (settings.maintenanceMode) throw new HttpError(503, "The platform is in maintenance mode");
  if (!settings.deploymentsEnabled) throw new HttpError(503, "New deployments are currently disabled");

  try {
    return await prisma.$transaction(
      async (tx) => {
        // Lock the node row so concurrent deployments cannot oversubscribe memory.
        await tx.$queryRaw`SELECT id FROM "Node" WHERE id = ${input.nodeId} FOR UPDATE`;
        const node = await tx.node.findUnique({ where: { id: input.nodeId } });
        if (!node) throw new HttpError(404, "Node not found");
        if (node.mode !== "ACTIVE") throw new HttpError(409, "This node is not accepting new deployments");
        if (!agentConnected(node)) throw new HttpError(409, "This node is currently offline");

        const owned = await tx.botInstance.count({ where: { ownerId: user.id } });
        if (owned >= user.maxBots) throw new HttpError(403, `Bot limit reached (${user.maxBots})`);
        const used = (await tx.botAllocation.aggregate({ where: { bot: { ownerId: user.id } }, _sum: { memoryMb: true } }))._sum.memoryMb ?? 0;
        if (used + input.memoryMb > user.maxMemoryMb) throw new HttpError(403, `Memory quota exceeded (${used}/${user.maxMemoryMb} MB used)`);
        const committed = (await tx.botAllocation.aggregate({ where: { nodeId: node.id }, _sum: { memoryMb: true } }))._sum.memoryMb ?? 0;
        if (committed + input.memoryMb > node.totalRamMb) throw new HttpError(409, "Not enough free memory on this node");

        const cpuLimit = Math.min(Math.max(input.memoryMb / 1024, 0.25), node.totalCpu);
        const files = [
          { path: "index.js", content: TEMPLATE_INDEX },
          { path: "package.json", content: TEMPLATE_PKG },
        ].map((f) => ({ ...f, size: Buffer.byteLength(f.content) }));
        return tx.botInstance.create({
          data: {
            name: input.name,
            ownerId: user.id,
            nodeId: node.id,
            runtime: input.runtime,
            allocation: { create: { nodeId: node.id, memoryMb: input.memoryMb, cpuLimit } },
            files: { create: files },
          },
        });
      },
      { timeout: 15000 }
    );
  } catch (e) {
    if ((e as { code?: string }).code === "P2002") throw new HttpError(409, "You already have a bot with that name");
    throw e;
  }
}

export async function botAction(botId: string, action: "start" | "stop" | "restart", actor: Pick<User, "id" | "role">) {
  const bot = await getOwnedBot(botId, actor);
  const isAdmin = actor.role === "ADMIN";
  if (bot.status === "DELETING") throw new HttpError(409, "Bot is being deleted");
  if (!agentConnected(bot.node)) throw new HttpError(409, "The node agent is offline, so the command cannot be delivered");

  if (action !== "stop") {
    const settings = await getSettings();
    if (!isAdmin && settings.maintenanceMode) throw new HttpError(503, "The platform is in maintenance mode");
    if (bot.owner.status !== "ACTIVE") throw new HttpError(403, "Account suspended");
    if (bot.node.mode !== "ACTIVE") throw new HttpError(409, `Node is in ${bot.node.mode.toLowerCase()} mode; bots on it cannot be started`);
  }

  const busy = await prisma.nodeCommand.count({ where: { botId, status: { in: ["PENDING", "DELIVERED"] } } });
  if (busy > 0) throw new HttpError(409, "Another command for this bot is still in progress");

  const active = bot.status === "RUNNING" || bot.status === "STARTING";
  if (action === "start" && active) throw new HttpError(409, "Bot is already running");
  if (action === "stop" && !active && bot.status !== "STOPPING") throw new HttpError(409, "Bot is not running");

  const type: CommandType = action === "start" ? "START" : action === "stop" ? "STOP" : "RESTART";
  await prisma.$transaction([
    prisma.nodeCommand.create({ data: { nodeId: bot.nodeId, botId, type } }),
    prisma.botInstance.update({ where: { id: botId }, data: { status: action === "stop" ? "STOPPING" : "STARTING" } }),
    prisma.botLog.create({ data: { botId, stream: "system", line: `Requested ${action}` } }),
  ]);
  return bot;
}

export async function queueStopIfRunning(bot: Pick<BotInstance, "id" | "nodeId" | "status">) {
  if (bot.status !== "RUNNING" && bot.status !== "STARTING") return false;
  await prisma.$transaction([
    prisma.nodeCommand.create({ data: { nodeId: bot.nodeId, botId: bot.id, type: "STOP" } }),
    prisma.botInstance.update({ where: { id: bot.id }, data: { status: "STOPPING" } }),
    prisma.botLog.create({ data: { botId: bot.id, stream: "system", line: "Stop requested by an administrator" } }),
  ]);
  return true;
}

export async function deleteBot(botId: string, actor: Pick<User, "id" | "role">, force = false) {
  const bot = await getOwnedBot(botId, actor);
  if (force && actor.role !== "ADMIN") throw new HttpError(403, "Only administrators can force delete");
  if (!bot.deployed || force) {
    await prisma.botInstance.delete({ where: { id: bot.id } });
    return { deleted: true, bot };
  }
  if (!agentConnected(bot.node)) {
    throw new HttpError(409, "The bot's data lives on a node that is offline. Try again when the node is back online.");
  }
  await prisma.$transaction([
    prisma.nodeCommand.create({ data: { nodeId: bot.nodeId, botId: bot.id, type: "DELETE" } }),
    prisma.botInstance.update({ where: { id: bot.id }, data: { status: "DELETING" } }),
  ]);
  return { deleted: false, bot };
}

export const encryptEnv = (env: Record<string, string>) => (Object.keys(env).length ? encrypt(JSON.stringify(env)) : null);

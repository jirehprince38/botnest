import { apiUser } from "@/lib/auth";
import { Ctx, route } from "@/lib/api";
import { getOwnedBot } from "@/lib/bots";
import { prisma } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export const GET = route<Ctx>(async (req, { params }) => {
  const user = await apiUser();
  await rateLimit(`console:${user.id}`, 120, 60);
  const bot = await getOwnedBot(params.id, user); // ownership enforced here
  const after = Math.max(0, parseInt(req.nextUrl.searchParams.get("after") ?? "0", 10) || 0);
  const rows = after
    ? await prisma.botLog.findMany({ where: { botId: bot.id, id: { gt: after } }, orderBy: { id: "asc" }, take: 500 })
    : (await prisma.botLog.findMany({ where: { botId: bot.id }, orderBy: { id: "desc" }, take: 200 })).reverse();
  return {
    status: bot.status,
    cpuPercent: bot.cpuPercent,
    memoryUsageMb: bot.memoryUsageMb,
    memoryLimitMb: bot.allocation?.memoryMb ?? 0,
    logs: rows.map((l) => ({ id: l.id, ts: l.ts.toISOString(), stream: l.stream, line: l.line })),
  };
});

import { z } from "zod";
import type { BotStatus } from "@prisma/client";
import { authenticateNode, BOT_ID_RE, HEARTBEAT_MS } from "@/lib/agent-auth";
import { body, route } from "@/lib/api";
import { prisma } from "@/lib/db";

const botId = z.string().regex(BOT_ID_RE);
const schema = z.object({
  version: z.string().max(32),
  cpuUsage: z.number().min(0).max(100),
  ramUsedMb: z.number().int().min(0),
  diskUsedGb: z.number().min(0),
  containers: z
    .array(
      z.object({
        botId,
        state: z.enum(["running", "exited", "created", "paused", "restarting", "removing", "dead"]),
        exitCode: z.number().int().nullable().optional(),
        cpuPercent: z.number().min(0).default(0),
        memoryMb: z.number().min(0).default(0),
      })
    )
    .max(500),
  logs: z.array(z.object({ botId, stream: z.enum(["stdout", "stderr", "system"]), line: z.string().max(4000), ts: z.string() })).max(1000).default([]),
  results: z.array(z.object({ commandId: z.string().max(40), ok: z.boolean(), error: z.string().max(500).optional() })).max(50).default([]),
});

const COMMAND_TIMEOUT_MS = 10 * 60 * 1000;

export const POST = route(async (req) => {
  const node = await authenticateNode(req);
  const data = await body(req, schema);
  const now = new Date();

  // 1. Command results reported by the agent.
  for (const r of data.results) {
    const cmd = await prisma.nodeCommand.findFirst({ where: { id: r.commandId, nodeId: node.id, status: "DELIVERED" } });
    if (!cmd) continue;
    await prisma.nodeCommand.update({ where: { id: cmd.id }, data: { status: r.ok ? "SUCCEEDED" : "FAILED", error: r.error, completedAt: now } });
    if (!cmd.botId) continue;
    const bot = await prisma.botInstance.findFirst({ where: { id: cmd.botId, nodeId: node.id } });
    if (!bot) continue;
    if (!r.ok) {
      await prisma.$transaction([
        prisma.botInstance.update({ where: { id: bot.id }, data: { status: "ERROR", cpuPercent: 0, memoryUsageMb: 0 } }),
        prisma.botLog.create({ data: { botId: bot.id, stream: "system", line: `${cmd.type} failed: ${r.error ?? "unknown error"}` } }),
      ]);
    } else if (cmd.type === "DELETE") {
      await prisma.botInstance.delete({ where: { id: bot.id } });
    } else if (cmd.type === "STOP") {
      await prisma.botInstance.update({ where: { id: bot.id }, data: { status: "STOPPED", cpuPercent: 0, memoryUsageMb: 0, startedAt: null } });
      await prisma.botLog.create({ data: { botId: bot.id, stream: "system", line: "Bot stopped" } });
    } else if (cmd.type === "START" || cmd.type === "RESTART") {
      await prisma.botInstance.update({ where: { id: bot.id }, data: { deployed: true } });
    }
  }

  // 2. Node metrics.
  await prisma.node.update({
    where: { id: node.id },
    data: { cpuUsage: data.cpuUsage, ramUsedMb: data.ramUsedMb, diskUsedGb: data.diskUsedGb, lastHeartbeatAt: now, agentVersion: data.version, containers: data.containers },
  });

  // 3. Reconcile bot state with what Docker actually reports (skip bots with commands in flight).
  const [bots, inflight] = await Promise.all([
    prisma.botInstance.findMany({ where: { nodeId: node.id } }),
    prisma.nodeCommand.findMany({ where: { nodeId: node.id, status: { in: ["PENDING", "DELIVERED"] }, botId: { not: null } }, select: { botId: true } }),
  ]);
  const busy = new Set(inflight.map((c) => c.botId));
  const reported = new Map(data.containers.map((c) => [c.botId, c]));
  await Promise.all(
    bots.map(async (b) => {
      if (busy.has(b.id) || b.status === "DELETING" || b.status === "CREATED") return;
      const c = reported.get(b.id);
      let next: BotStatus | null = null;
      let note: string | null = null;
      if (c?.state === "running") next = "RUNNING";
      else if (c?.state === "restarting") next = "STARTING";
      else if (["RUNNING", "STARTING", "STOPPING"].includes(b.status)) {
        if (c && c.exitCode && c.exitCode !== 0) { next = "CRASHED"; note = `Process exited with code ${c.exitCode}`; }
        else { next = "STOPPED"; note = "Process exited"; }
      }
      const running = next === "RUNNING";
      if (!next && !(b.cpuPercent || b.memoryUsageMb)) return;
      await prisma.botInstance.update({
        where: { id: b.id },
        data: {
          ...(next ? { status: next } : {}),
          cpuPercent: running ? c!.cpuPercent : 0,
          memoryUsageMb: running ? c!.memoryMb : 0,
          ...(running && b.status !== "RUNNING" ? { startedAt: now } : {}),
          ...(next && next !== "RUNNING" ? { startedAt: null } : {}),
        },
      });
      if (note) await prisma.botLog.create({ data: { botId: b.id, stream: "system", line: note } });
    })
  );

  // 4. Console logs (only for bots that belong to this node).
  const mine = new Set(bots.map((b) => b.id));
  const rows = data.logs.filter((l) => mine.has(l.botId)).map((l) => {
    const t = new Date(l.ts);
    return { botId: l.botId, stream: l.stream, line: l.line, ts: isNaN(t.getTime()) ? now : t };
  });
  if (rows.length) {
    await prisma.botLog.createMany({ data: rows });
    if (Math.random() < 0.1) {
      for (const id of new Set(rows.map((r) => r.botId))) {
        await prisma.$executeRaw`DELETE FROM "BotLog" WHERE "botId" = ${id} AND id < COALESCE((SELECT id FROM "BotLog" WHERE "botId" = ${id} ORDER BY id DESC OFFSET 2000 LIMIT 1), 0)`;
      }
    }
  }

  // 5. History for charts (at most one row per 30s, kept 24h).
  const last = await prisma.nodeHeartbeat.findFirst({ where: { nodeId: node.id }, orderBy: { createdAt: "desc" }, select: { createdAt: true } });
  if (!last || now.getTime() - last.createdAt.getTime() > 30_000) {
    await prisma.nodeHeartbeat.create({
      data: { nodeId: node.id, cpuUsage: data.cpuUsage, ramUsedMb: data.ramUsedMb, diskUsedGb: data.diskUsedGb, containerCount: data.containers.length },
    });
    if (Math.random() < 0.05) await prisma.nodeHeartbeat.deleteMany({ where: { createdAt: { lt: new Date(now.getTime() - 24 * 3600_000) } } });
  }

  // 6. Time out commands that never completed.
  const stale = await prisma.nodeCommand.findMany({ where: { nodeId: node.id, status: { in: ["PENDING", "DELIVERED"] }, createdAt: { lt: new Date(now.getTime() - COMMAND_TIMEOUT_MS) } } });
  for (const c of stale) {
    await prisma.nodeCommand.update({ where: { id: c.id }, data: { status: "FAILED", error: "Timed out", completedAt: now } });
    if (c.botId) await prisma.botInstance.updateMany({ where: { id: c.botId, status: { in: ["STARTING", "STOPPING", "DELETING"] } }, data: { status: "ERROR" } });
  }

  // 7. Hand out pending commands.
  const pending = await prisma.nodeCommand.findMany({ where: { nodeId: node.id, status: "PENDING" }, orderBy: { createdAt: "asc" }, take: 20 });
  if (pending.length) {
    await prisma.nodeCommand.updateMany({ where: { id: { in: pending.map((c) => c.id) } }, data: { status: "DELIVERED", deliveredAt: now } });
  }
  return { commands: pending.map((c) => ({ id: c.id, type: c.type, botId: c.botId })), intervalMs: HEARTBEAT_MS };
});

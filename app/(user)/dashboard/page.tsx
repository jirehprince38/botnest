import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { PageHeader, StatCard } from "@/components/page";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { UsageBars } from "@/components/charts";
import { AutoRefresh } from "@/components/auto-refresh";
import { formatMb, pct, timeAgo } from "@/lib/utils";

export default async function Overview() {
  const user = await requireUser();
  const [bots, activity] = await Promise.all([
    prisma.botInstance.findMany({ where: { ownerId: user.id }, include: { allocation: true }, orderBy: { name: "asc" } }),
    prisma.activityLog.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 8 }),
  ]);
  const running = bots.filter((b) => b.status === "RUNNING");
  const allocMb = bots.reduce((a, b) => a + (b.allocation?.memoryMb ?? 0), 0);
  const usedMb = running.reduce((a, b) => a + b.memoryUsageMb, 0);
  const runningAlloc = running.reduce((a, b) => a + (b.allocation?.memoryMb ?? 0), 0);
  const cpuAlloc = running.reduce((a, b) => a + (b.allocation?.cpuLimit ?? 0), 0) * 100;
  const cpuUsed = running.reduce((a, b) => a + b.cpuPercent, 0);

  return (
    <>
      <AutoRefresh ms={10000} />
      <PageHeader title={`Welcome back, ${user.name.split(" ")[0]}`} description="A live view of your bots and resources." />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total bots" value={bots.length} sub={`${user.maxBots - bots.length} slot(s) left`} />
        <StatCard label="Running" value={running.length} />
        <StatCard label="Offline" value={bots.length - running.length} />
        <StatCard label="Available resources" value={formatMb(Math.max(0, user.maxMemoryMb - allocMb))} sub={`of ${formatMb(user.maxMemoryMb)} memory quota`} progress={pct(allocMb, user.maxMemoryMb)} />
        <StatCard label="CPU usage" value={`${cpuUsed.toFixed(1)}%`} sub={`${(cpuAlloc / 100).toFixed(2)} cores allocated to running bots`} progress={pct(cpuUsed, cpuAlloc)} />
        <StatCard label="RAM usage" value={formatMb(usedMb)} sub={`of ${formatMb(runningAlloc)} allocated to running bots`} progress={pct(usedMb, runningAlloc)} />
      </div>
      <div className="mt-6 grid gap-4 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHeader><CardTitle>Memory by bot</CardTitle></CardHeader>
          <CardContent><UsageBars data={bots.map((b) => ({ name: b.name, used: Math.round(b.memoryUsageMb), limit: b.allocation?.memoryMb ?? 0 }))} /></CardContent>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle>Recent activity</CardTitle></CardHeader>
          <CardContent>
            {activity.length === 0 && <p className="py-6 text-sm text-muted-foreground">Nothing yet. <Link href="/bots/new" className="text-primary hover:underline">Create a bot</Link> to get started.</p>}
            <ul className="space-y-3">
              {activity.map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-3 text-sm">
                  <span className="truncate">{a.action.replace(".", " · ").replace(/_/g, " ")}</span>
                  <span className="shrink-0 text-xs text-muted-foreground">{timeAgo(a.createdAt)}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>
    </>
  );
}

import { prisma } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { nodeStatus } from "@/lib/nodes";
import { PageHeader, StatCard } from "@/components/page";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badge";
import { UsageBars } from "@/components/charts";
import { AutoRefresh } from "@/components/auto-refresh";
import { formatMb, pct } from "@/lib/utils";

export default async function AdminDashboard() {
  const [users, nodes, bots, running, settings] = await Promise.all([
    prisma.user.count(),
    prisma.node.findMany(),
    prisma.botInstance.count(),
    prisma.botInstance.count({ where: { status: "RUNNING" } }),
    getSettings(),
  ]);
  const statuses = nodes.map(nodeStatus);
  const live = nodes.filter((n) => nodeStatus(n) === "ONLINE" || nodeStatus(n) === "MAINTENANCE").filter((n) => n.lastHeartbeatAt);
  const cores = live.reduce((a, n) => a + n.totalCpu, 0);
  const cpu = cores ? live.reduce((a, n) => a + n.cpuUsage * n.totalCpu, 0) / cores : 0;
  const ramUsed = live.reduce((a, n) => a + n.ramUsedMb, 0);
  const ramTotal = live.reduce((a, n) => a + n.totalRamMb, 0);

  return (
    <>
      <AutoRefresh ms={10000} />
      <PageHeader title="Admin dashboard" description="Platform-wide health and usage." actions={<StatusBadge status={settings.hostingStatus} />} />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total users" value={users} />
        <StatCard label="Total nodes" value={nodes.length} />
        <StatCard label="Online nodes" value={statuses.filter((s) => s === "ONLINE").length} />
        <StatCard label="Offline nodes" value={statuses.filter((s) => s === "OFFLINE").length} sub={`${statuses.filter((s) => s === "DISABLED" || s === "MAINTENANCE").length} disabled / maintenance`} />
        <StatCard label="Bot instances" value={bots} />
        <StatCard label="Running bots" value={running} />
        <StatCard label="CPU usage (live nodes)" value={`${cpu.toFixed(1)}%`} progress={Math.round(cpu)} />
        <StatCard label="RAM usage (live nodes)" value={formatMb(ramUsed)} sub={`of ${formatMb(ramTotal)}`} progress={pct(ramUsed, ramTotal)} />
      </div>
      <Card className="mt-6">
        <CardHeader><CardTitle>RAM per node (MB)</CardTitle></CardHeader>
        <CardContent><UsageBars data={nodes.map((n) => ({ name: n.name, used: n.ramUsedMb, limit: n.totalRamMb }))} /></CardContent>
      </Card>
    </>
  );
}

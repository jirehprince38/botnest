import Link from "next/link";
import { prisma } from "@/lib/db";
import { PageHeader } from "@/components/page";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { Progress } from "@/components/ui/badge";
import { formatMb, pct } from "@/lib/utils";

export default async function Resources() {
  const [nodes, allocs, users] = await Promise.all([
    prisma.node.findMany({ orderBy: { name: "asc" } }),
    prisma.botAllocation.groupBy({ by: ["nodeId"], _sum: { memoryMb: true, cpuLimit: true } }),
    prisma.user.findMany({ include: { bots: { select: { allocation: { select: { memoryMb: true } } } } }, orderBy: { createdAt: "desc" }, take: 100 }),
  ]);
  const a = new Map(allocs.map((x) => [x.nodeId, x._sum]));
  return (
    <>
      <PageHeader title="Resources" description="Capacity committed per node, and per-user quotas. Edit a user's limits from their profile." />
      <Card className="mb-6">
        <CardHeader><CardTitle>Node capacity</CardTitle></CardHeader>
        {nodes.length === 0 ? <Empty>No nodes.</Empty> : (
          <Table><THead><TR><TH>Node</TH><TH>Memory committed</TH><TH>CPU committed</TH></TR></THead>
            <TBody>{nodes.map((n) => {
              const mem = a.get(n.id)?.memoryMb ?? 0, cpu = a.get(n.id)?.cpuLimit ?? 0;
              return <TR key={n.id}><TD><Link className="hover:text-primary" href={`/admin/nodes/${n.id}`}>{n.name}</Link></TD>
                <TD className="min-w-48"><div className="mb-1 text-xs">{formatMb(mem)} / {formatMb(n.totalRamMb)}</div><Progress value={pct(mem, n.totalRamMb)} /></TD>
                <TD className="min-w-48"><div className="mb-1 text-xs">{cpu.toFixed(2)} / {n.totalCpu} cores</div><Progress value={pct(cpu, n.totalCpu)} /></TD></TR>;
            })}</TBody></Table>
        )}
      </Card>
      <Card>
        <CardHeader><CardTitle>User quotas</CardTitle></CardHeader>
        <Table><THead><TR><TH>User</TH><TH>Bots</TH><TH>Memory</TH></TR></THead>
          <TBody>{users.map((u) => {
            const mem = u.bots.reduce((s, b) => s + (b.allocation?.memoryMb ?? 0), 0);
            return <TR key={u.id}><TD><Link className="hover:text-primary" href={`/admin/users/${u.id}`}>{u.email}</Link></TD><TD>{u.bots.length} / {u.maxBots}</TD>
              <TD className="min-w-48"><div className="mb-1 text-xs">{formatMb(mem)} / {formatMb(u.maxMemoryMb)}</div><Progress value={pct(mem, u.maxMemoryMb)} /></TD></TR>;
          })}</TBody></Table>
      </Card>
    </>
  );
}

import Link from "next/link";
import { Plus } from "lucide-react";
import { prisma } from "@/lib/db";
import { nodeStatus } from "@/lib/nodes";
import { PageHeader } from "@/components/page";
import { Card, CardContent } from "@/components/ui/card";
import { Empty, Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { Progress, StatusBadge } from "@/components/ui/badge";
import { JsonForm } from "@/components/json-form";
import { AutoRefresh } from "@/components/auto-refresh";
import { formatMb, pct, timeAgo } from "@/lib/utils";
import { nodeFields } from "@/components/node-fields";

export default async function NodesPage() {
  const nodes = await prisma.node.findMany({ include: { _count: { select: { bots: true } } }, orderBy: { name: "asc" } });
  return (
    <>
      <AutoRefresh ms={5000} />
      <PageHeader title="Nodes" description="Each node is a VPS running the BOTNEST agent." />
      <details className="group mb-6">
        <summary className="inline-flex h-9 cursor-pointer list-none items-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground"><Plus className="h-4 w-4" /> Add node</summary>
        <Card className="mt-3 max-w-2xl"><CardContent className="pt-5"><JsonForm action="/api/admin/nodes" submit="Create node" reset columns={2} fields={nodeFields()} /></CardContent></Card>
      </details>
      <Card>
        {nodes.length === 0 ? <Empty>No nodes yet. Add one, then install the agent on the VPS.</Empty> : (
          <Table>
            <THead><TR><TH>Node</TH><TH>Status</TH><TH>Location / IP</TH><TH>CPU</TH><TH>RAM</TH><TH>Bots</TH><TH>Last seen</TH></TR></THead>
            <TBody>{nodes.map((n) => (
              <TR key={n.id}>
                <TD><Link href={`/admin/nodes/${n.id}`} className="font-medium hover:text-primary">{n.name}</Link></TD>
                <TD><StatusBadge status={nodeStatus(n)} /></TD>
                <TD className="text-muted-foreground">{n.location}<div className="text-xs">{n.ipAddress}</div></TD>
                <TD className="min-w-28"><div className="mb-1 text-xs tabular-nums">{n.cpuUsage.toFixed(0)}% of {n.totalCpu} vCPU</div><Progress value={n.cpuUsage} /></TD>
                <TD className="min-w-32"><div className="mb-1 text-xs tabular-nums">{formatMb(n.ramUsedMb)} / {formatMb(n.totalRamMb)}</div><Progress value={pct(n.ramUsedMb, n.totalRamMb)} /></TD>
                <TD>{n._count.bots}</TD>
                <TD className="text-muted-foreground">{timeAgo(n.lastHeartbeatAt)}</TD>
              </TR>
            ))}</TBody>
          </Table>
        )}
      </Card>
    </>
  );
}

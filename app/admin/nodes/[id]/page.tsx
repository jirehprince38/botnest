import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { agentConnected, nodeStatus } from "@/lib/nodes";
import { PageHeader, StatCard } from "@/components/page";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { StatusBadge } from "@/components/ui/badge";
import { HistoryChart } from "@/components/charts";
import { JsonForm } from "@/components/json-form";
import { NodeActions } from "@/components/node-actions";
import { AutoRefresh } from "@/components/auto-refresh";
import { nodeFields } from "@/components/node-fields";
import { formatMb, pct, timeAgo } from "@/lib/utils";

type Container = { botId: string; state: string; cpuPercent: number; memoryMb: number };

export default async function NodeDetail({ params }: { params: { id: string } }) {
  const node = await prisma.node.findUnique({
    where: { id: params.id },
    include: { credential: true, bots: { include: { owner: true, allocation: true } }, allocations: true },
  });
  if (!node) notFound();
  const history = await prisma.nodeHeartbeat.findMany({ where: { nodeId: node.id }, orderBy: { createdAt: "desc" }, take: 120 });
  const chart = history.reverse().map((h) => ({
    t: h.createdAt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false }),
    cpu: Math.round(h.cpuUsage), ram: pct(h.ramUsedMb, node.totalRamMb),
  }));
  const containers = (node.containers as unknown as Container[]) ?? [];
  const botName = new Map(node.bots.map((b) => [b.id, b.name]));
  const committed = node.allocations.reduce((a, x) => a + x.memoryMb, 0);
  const info = node.agentInfo as null | { hostname: string; platform: string; cpus: number; ramMb: number; diskGb: number; dockerVersion: string };

  return (
    <>
      <AutoRefresh ms={5000} />
      <PageHeader title={node.name} description={`${node.location} - ${node.ipAddress}`} actions={<StatusBadge status={nodeStatus(node)} />} />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="CPU" value={`${node.cpuUsage.toFixed(1)}%`} sub={`${node.totalCpu} vCPU`} progress={Math.round(node.cpuUsage)} />
        <StatCard label="RAM in use" value={formatMb(node.ramUsedMb)} sub={`of ${formatMb(node.totalRamMb)}`} progress={pct(node.ramUsedMb, node.totalRamMb)} />
        <StatCard label="RAM available for bots" value={formatMb(Math.max(0, node.totalRamMb - committed))} sub={`${formatMb(committed)} allocated`} progress={pct(committed, node.totalRamMb)} />
        <StatCard label="Disk" value={`${node.diskUsedGb.toFixed(1)} GB`} sub={`of ${node.diskGb} GB`} progress={pct(node.diskUsedGb, node.diskGb)} />
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2"><CardHeader><CardTitle>CPU and RAM (last hour or so)</CardTitle></CardHeader><CardContent><HistoryChart data={chart} /></CardContent></Card>
        <Card>
          <CardHeader><CardTitle>Agent</CardTitle></CardHeader>
          <CardContent className="space-y-1.5 text-sm">
            <Row k="Connection" v={agentConnected(node) ? "Connected" : "Disconnected"} />
            <Row k="Last heartbeat" v={timeAgo(node.lastHeartbeatAt)} />
            <Row k="Version" v={node.agentVersion ?? "-"} />
            <Row k="Node ID" v={<code className="text-xs">{node.id}</code>} />
            <Row k="Secret" v={<code className="text-xs">{node.credential?.secretPrefix}…</code>} />
            {info && <><Row k="Host" v={info.hostname} /><Row k="Docker" v={info.dockerVersion} /><Row k="Reported HW" v={`${info.cpus} vCPU / ${formatMb(info.ramMb)} / ${info.diskGb} GB`} /></>}
          </CardContent>
        </Card>
      </div>
      <Card className="mt-4"><CardHeader><CardTitle>Controls</CardTitle></CardHeader><CardContent><NodeActions nodeId={node.id} mode={node.mode} /></CardContent></Card>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Running containers ({containers.filter((c) => c.state === "running").length})</CardTitle></CardHeader>
          {containers.length === 0 ? <Empty>No containers reported.</Empty> : (
            <Table><THead><TR><TH>Bot</TH><TH>State</TH><TH>CPU</TH><TH>RAM</TH></TR></THead>
              <TBody>{containers.map((c) => <TR key={c.botId}><TD>{botName.get(c.botId) ?? <span className="text-muted-foreground">unknown ({c.botId.slice(0, 6)})</span>}</TD><TD>{c.state}</TD><TD>{c.cpuPercent}%</TD><TD>{c.memoryMb} MB</TD></TR>)}</TBody></Table>
          )}
        </Card>
        <Card>
          <CardHeader><CardTitle>Assigned bots ({node.bots.length})</CardTitle></CardHeader>
          {node.bots.length === 0 ? <Empty>No bots on this node.</Empty> : (
            <Table><THead><TR><TH>Bot</TH><TH>Owner</TH><TH>Status</TH><TH>Memory</TH></TR></THead>
              <TBody>{node.bots.map((b) => <TR key={b.id}><TD>{b.name}</TD><TD className="text-muted-foreground"><Link href={`/admin/users/${b.ownerId}`} className="hover:text-primary">{b.owner.email}</Link></TD><TD><StatusBadge status={b.status} /></TD><TD>{b.allocation?.memoryMb} MB</TD></TR>)}</TBody></Table>
          )}
        </Card>
      </div>
      <Card className="mt-4 max-w-2xl"><CardHeader><CardTitle>Edit node</CardTitle></CardHeader>
        <CardContent><JsonForm action={`/api/admin/nodes/${node.id}`} method="PATCH" submit="Save changes" columns={2} fields={nodeFields(node)} /></CardContent></Card>
    </>
  );
}

const Row = ({ k, v }: { k: string; v: React.ReactNode }) => (
  <div className="flex items-center justify-between gap-3"><span className="text-muted-foreground">{k}</span><span className="truncate">{v}</span></div>
);

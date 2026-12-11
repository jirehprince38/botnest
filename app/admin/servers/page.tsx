import { prisma } from "@/lib/db";
import { PageHeader } from "@/components/page";
import { Card } from "@/components/ui/card";
import { Empty, Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { AutoRefresh } from "@/components/auto-refresh";

type Container = { botId: string; state: string; exitCode?: number | null; cpuPercent: number; memoryMb: number };

export default async function ServersPage() {
  const [nodes, bots] = await Promise.all([prisma.node.findMany({ orderBy: { name: "asc" } }), prisma.botInstance.findMany({ select: { id: true, name: true, owner: { select: { email: true } } } })]);
  const byId = new Map(bots.map((b) => [b.id, b]));
  const rows = nodes.flatMap((n) => ((n.containers as unknown as Container[]) ?? []).map((c) => ({ node: n.name, ...c })));
  return (
    <>
      <AutoRefresh ms={5000} />
      <PageHeader title="Servers" description="Every Docker container reported by node agents, across all nodes." />
      <Card>
        {rows.length === 0 ? <Empty>No containers reported.</Empty> : (
          <Table><THead><TR><TH>Container</TH><TH>Owner</TH><TH>Node</TH><TH>State</TH><TH>CPU</TH><TH>RAM</TH></TR></THead>
            <TBody>{rows.map((r) => (
              <TR key={`${r.node}-${r.botId}`}>
                <TD className="font-medium">{byId.get(r.botId)?.name ?? `botnest-${r.botId.slice(0, 8)}`}</TD>
                <TD className="text-muted-foreground">{byId.get(r.botId)?.owner.email ?? "orphaned"}</TD>
                <TD>{r.node}</TD><TD>{r.state}{r.exitCode ? ` (${r.exitCode})` : ""}</TD><TD>{r.cpuPercent}%</TD><TD>{r.memoryMb} MB</TD>
              </TR>
            ))}</TBody></Table>
        )}
      </Card>
    </>
  );
}

import { prisma } from "@/lib/db";
import { PageHeader } from "@/components/page";
import { Card } from "@/components/ui/card";
import { Empty, Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";

export default async function Allocations() {
  const rows = await prisma.botAllocation.findMany({ include: { bot: { include: { owner: true } }, node: true }, orderBy: { node: { name: "asc" } }, take: 300 });
  return (
    <>
      <PageHeader title="Allocations" description="Memory and CPU reserved for each bot. Reserved memory is what the scheduler counts against a node's capacity." />
      <Card>
        {rows.length === 0 ? <Empty>No allocations.</Empty> : (
          <Table><THead><TR><TH>Bot</TH><TH>Owner</TH><TH>Node</TH><TH>Memory</TH><TH>CPU limit</TH></TR></THead>
            <TBody>{rows.map((a) => <TR key={a.id}><TD className="font-medium">{a.bot.name}</TD><TD className="text-muted-foreground">{a.bot.owner.email}</TD><TD>{a.node.name}</TD><TD>{a.memoryMb} MB</TD><TD>{a.cpuLimit.toFixed(2)} cores</TD></TR>)}</TBody></Table>
        )}
      </Card>
    </>
  );
}

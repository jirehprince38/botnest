import { prisma } from "@/lib/db";
import { PageHeader } from "@/components/page";
import { Card } from "@/components/ui/card";
import { Empty, Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { StatusBadge } from "@/components/ui/badge";
import { BotControls } from "@/components/bot-controls";
import { ApiButton } from "@/components/api-button";
import { AutoRefresh } from "@/components/auto-refresh";

export default async function AdminBots() {
  const bots = await prisma.botInstance.findMany({ include: { owner: true, node: true, allocation: true }, orderBy: { createdAt: "desc" }, take: 200 });
  return (
    <>
      <AutoRefresh ms={5000} />
      <PageHeader title="Bot instances" description="Admins can start, stop or force-delete any bot." />
      <Card>
        {bots.length === 0 ? <Empty>No bots.</Empty> : (
          <Table><THead><TR><TH>Bot</TH><TH>Owner</TH><TH>Node</TH><TH>Status</TH><TH>Memory</TH><TH /></TR></THead>
            <TBody>{bots.map((b) => (
              <TR key={b.id}>
                <TD className="font-medium">{b.name}</TD><TD className="text-muted-foreground">{b.owner.email}</TD><TD>{b.node.name}</TD>
                <TD><StatusBadge status={b.status} /></TD><TD>{Math.round(b.memoryUsageMb)} / {b.allocation?.memoryMb} MB</TD>
                <TD className="flex justify-end gap-2"><BotControls botId={b.id} status={b.status} />
                  <ApiButton url={`/api/bots/${b.id}?force=1`} method="DELETE" label="Force delete" variant="destructive" confirm="Force delete removes the database record immediately. If the node is unreachable, data may remain on the VPS. Continue?" /></TD>
              </TR>
            ))}</TBody></Table>
        )}
      </Card>
    </>
  );
}

import { prisma } from "@/lib/db";
import { PageHeader } from "@/components/page";
import { Card } from "@/components/ui/card";
import { Empty, Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { Input } from "@/components/ui/form";
import { Button } from "@/components/ui/button";

export default async function Logs({ searchParams }: { searchParams: { q?: string } }) {
  const q = (searchParams.q ?? "").trim().slice(0, 60);
  const logs = await prisma.activityLog.findMany({ where: q ? { action: { contains: q } } : {}, include: { user: { select: { email: true } } }, orderBy: { createdAt: "desc" }, take: 150 });
  return (
    <>
      <PageHeader title="Activity logs" description="Audit trail of authentication, bot, node and admin actions." actions={
        <form className="flex gap-2"><Input name="q" defaultValue={q} placeholder="Filter by action, e.g. node." className="w-56" /><Button variant="secondary">Filter</Button></form>} />
      <Card>
        {logs.length === 0 ? <Empty>No entries.</Empty> : (
          <Table><THead><TR><TH>Time</TH><TH>Actor</TH><TH>Action</TH><TH>Target</TH><TH>IP</TH></TR></THead>
            <TBody>{logs.map((l) => (
              <TR key={l.id}>
                <TD className="whitespace-nowrap text-muted-foreground">{l.createdAt.toISOString().replace("T", " ").slice(0, 19)}</TD>
                <TD>{l.user?.email ?? <span className="text-muted-foreground">system</span>}</TD>
                <TD className="font-medium">{l.action}</TD>
                <TD className="text-muted-foreground">{l.targetType ? `${l.targetType}:${l.targetId?.slice(0, 8)}` : "-"}</TD>
                <TD className="text-muted-foreground">{l.ip ?? "-"}</TD>
              </TR>
            ))}</TBody></Table>
        )}
      </Card>
    </>
  );
}

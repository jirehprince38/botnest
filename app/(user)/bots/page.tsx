import Link from "next/link";
import { Plus } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { PageHeader } from "@/components/page";
import { Card } from "@/components/ui/card";
import { Empty, Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { StatusBadge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { BotControls } from "@/components/bot-controls";
import { AutoRefresh } from "@/components/auto-refresh";
import { RUNTIMES } from "@/lib/bots";

export default async function BotsPage() {
  const user = await requireUser();
  const bots = await prisma.botInstance.findMany({ where: { ownerId: user.id }, include: { node: true, allocation: true }, orderBy: { createdAt: "desc" } });
  return (
    <>
      <AutoRefresh ms={5000} />
      <PageHeader title="My Bots" description={`${bots.length} of ${user.maxBots} bots used`} actions={<Link href="/bots/new" className={buttonVariants()}><Plus className="h-4 w-4" /> Create bot</Link>} />
      <Card>
        {bots.length === 0 ? <Empty>No bots yet.</Empty> : (
          <Table>
            <THead><TR><TH>Name</TH><TH>Status</TH><TH>Node</TH><TH>Runtime</TH><TH>CPU</TH><TH>Memory</TH><TH /></TR></THead>
            <TBody>
              {bots.map((b) => (
                <TR key={b.id}>
                  <TD><Link href={`/bots/${b.id}`} className="font-medium hover:text-primary">{b.name}</Link></TD>
                  <TD><StatusBadge status={b.status} /></TD>
                  <TD className="text-muted-foreground">{b.node.name}</TD>
                  <TD className="text-muted-foreground">{RUNTIMES[b.runtime].label}</TD>
                  <TD className="tabular-nums">{b.cpuPercent.toFixed(1)}%</TD>
                  <TD className="tabular-nums">{Math.round(b.memoryUsageMb)} / {b.allocation?.memoryMb ?? 0} MB</TD>
                  <TD className="flex justify-end"><BotControls botId={b.id} status={b.status} /></TD>
                </TR>
              ))}
            </TBody>
          </Table>
        )}
      </Card>
    </>
  );
}

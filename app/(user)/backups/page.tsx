import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { PageHeader } from "@/components/page";
import { BotPicker, NoBots } from "@/components/bot-picker";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { JsonForm } from "@/components/json-form";
import { ApiButton } from "@/components/api-button";
import { timeAgo } from "@/lib/utils";

export default async function BackupsPage({ searchParams }: { searchParams: { bot?: string } }) {
  const user = await requireUser();
  const bots = await prisma.botInstance.findMany({ where: { ownerId: user.id }, select: { id: true, name: true }, orderBy: { name: "asc" } });
  const current = bots.find((b) => b.id === searchParams.bot) ?? bots[0];
  const backups = current ? await prisma.backup.findMany({ where: { botId: current.id }, orderBy: { createdAt: "desc" }, select: { id: true, name: true, sizeBytes: true, createdAt: true } }) : [];
  return (
    <>
      <PageHeader title="Backups" description="Snapshots of your bot's files (up to 10 per bot). Restoring replaces the current files." />
      {!current ? <NoBots /> : (<>
        <BotPicker bots={bots} basePath="/backups" current={current.id} />
        <div className="grid gap-4 lg:grid-cols-3">
          <Card>
            <CardHeader><CardTitle>New backup</CardTitle></CardHeader>
            <CardContent><JsonForm action={`/api/bots/${current.id}/backups`} submit="Create backup" reset fields={[{ name: "name", label: "Name", required: true, placeholder: "before-refactor" }]} /></CardContent>
          </Card>
          <Card className="lg:col-span-2">
            {backups.length === 0 ? <Empty>No backups for {current.name} yet.</Empty> : (
              <Table>
                <THead><TR><TH>Name</TH><TH>Size</TH><TH>Created</TH><TH /></TR></THead>
                <TBody>{backups.map((b) => (
                  <TR key={b.id}>
                    <TD className="font-medium">{b.name}</TD>
                    <TD className="text-muted-foreground">{(b.sizeBytes / 1024).toFixed(1)} KB</TD>
                    <TD className="text-muted-foreground">{timeAgo(b.createdAt)}</TD>
                    <TD className="flex justify-end gap-2">
                      <ApiButton url={`/api/bots/${current.id}/backups/${b.id}`} label="Restore" confirm="Replace the bot's current files with this backup?" />
                      <ApiButton url={`/api/bots/${current.id}/backups/${b.id}`} method="DELETE" label="Delete" variant="destructive" confirm="Delete this backup?" />
                    </TD>
                  </TR>
                ))}</TBody>
              </Table>
            )}
          </Card>
        </div>
      </>)}
    </>
  );
}

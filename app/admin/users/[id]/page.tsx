import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { PageHeader } from "@/components/page";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { StatusBadge } from "@/components/ui/badge";
import { JsonForm } from "@/components/json-form";
import { ApiButton } from "@/components/api-button";
import { timeAgo } from "@/lib/utils";

export default async function UserDetail({ params }: { params: { id: string } }) {
  const user = await prisma.user.findUnique({ where: { id: params.id }, include: { bots: { include: { node: true, allocation: true } } } });
  if (!user) notFound();
  const activity = await prisma.activityLog.findMany({ where: { OR: [{ userId: user.id }, { targetId: user.id }] }, orderBy: { createdAt: "desc" }, take: 25 });
  const url = `/api/admin/users/${user.id}`;
  return (
    <>
      <PageHeader title={user.name} description={user.email} actions={<>
        <StatusBadge status={user.status} />
        {user.status === "ACTIVE"
          ? <ApiButton url={url} method="PATCH" payload={{ status: "SUSPENDED" }} label="Suspend" variant="destructive" confirm="Suspend this account? Their sessions end and running bots are stopped." />
          : <ApiButton url={url} method="PATCH" payload={{ status: "ACTIVE" }} label="Reactivate" variant="success" />}
      </>} />
      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader><CardTitle>Resource limits</CardTitle></CardHeader>
          <CardContent><JsonForm action={url} method="PATCH" submit="Save limits" fields={[
            { name: "maxBots", label: "Max bots", type: "number", defaultValue: user.maxBots },
            { name: "maxMemoryMb", label: "Max total memory (MB)", type: "number", defaultValue: user.maxMemoryMb },
          ]} /></CardContent>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader><CardTitle>Bot instances</CardTitle></CardHeader>
          {user.bots.length === 0 ? <Empty>No bots.</Empty> : (
            <Table><THead><TR><TH>Name</TH><TH>Status</TH><TH>Node</TH><TH>Memory</TH></TR></THead>
              <TBody>{user.bots.map((b) => (
                <TR key={b.id}><TD><Link className="hover:text-primary" href={`/admin/bots`}>{b.name}</Link></TD><TD><StatusBadge status={b.status} /></TD><TD>{b.node.name}</TD><TD>{b.allocation?.memoryMb ?? 0} MB</TD></TR>
              ))}</TBody></Table>
          )}
        </Card>
      </div>
      <Card className="mt-4">
        <CardHeader><CardTitle>Account activity</CardTitle></CardHeader>
        {activity.length === 0 ? <Empty>No activity.</Empty> : (
          <Table><THead><TR><TH>Action</TH><TH>IP</TH><TH>When</TH></TR></THead>
            <TBody>{activity.map((a) => <TR key={a.id}><TD>{a.action}</TD><TD className="text-muted-foreground">{a.ip ?? "-"}</TD><TD className="text-muted-foreground">{timeAgo(a.createdAt)}</TD></TR>)}</TBody></Table>
        )}
      </Card>
    </>
  );
}

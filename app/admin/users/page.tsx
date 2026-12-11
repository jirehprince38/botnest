import Link from "next/link";
import { prisma } from "@/lib/db";
import { PageHeader } from "@/components/page";
import { Card } from "@/components/ui/card";
import { Empty, Table, TBody, TD, TH, THead, TR } from "@/components/ui/table";
import { StatusBadge, Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { timeAgo } from "@/lib/utils";

export default async function UsersPage({ searchParams }: { searchParams: { q?: string } }) {
  const q = (searchParams.q ?? "").trim().slice(0, 100);
  const users = await prisma.user.findMany({
    where: q ? { OR: [{ email: { contains: q, mode: "insensitive" } }, { name: { contains: q, mode: "insensitive" } }] } : {},
    include: { _count: { select: { bots: true } } },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  return (
    <>
      <PageHeader title="Users" actions={
        <form className="flex gap-2"><Input name="q" defaultValue={q} placeholder="Search name or email" className="w-56" /><Button variant="secondary">Search</Button></form>
      } />
      <Card>
        {users.length === 0 ? <Empty>No users found.</Empty> : (
          <Table>
            <THead><TR><TH>User</TH><TH>Role</TH><TH>Status</TH><TH>Bots</TH><TH>Last login</TH></TR></THead>
            <TBody>{users.map((u) => (
              <TR key={u.id}>
                <TD><Link href={`/admin/users/${u.id}`} className="font-medium hover:text-primary">{u.name}</Link><div className="text-xs text-muted-foreground">{u.email}</div></TD>
                <TD>{u.role === "ADMIN" ? <Badge tone="blue">Admin</Badge> : <span className="text-muted-foreground">User</span>}</TD>
                <TD><StatusBadge status={u.status} /></TD>
                <TD>{u._count.bots} / {u.maxBots}</TD>
                <TD className="text-muted-foreground">{timeAgo(u.lastLoginAt)}</TD>
              </TR>
            ))}</TBody>
          </Table>
        )}
      </Card>
    </>
  );
}

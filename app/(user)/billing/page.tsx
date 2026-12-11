import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { PageHeader, StatCard } from "@/components/page";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatMb, pct } from "@/lib/utils";

export default async function BillingPage() {
  const user = await requireUser();
  const [bots, alloc] = await Promise.all([
    prisma.botInstance.count({ where: { ownerId: user.id } }),
    prisma.botAllocation.aggregate({ where: { bot: { ownerId: user.id } }, _sum: { memoryMb: true } }),
  ]);
  const mem = alloc._sum.memoryMb ?? 0;
  return (
    <>
      <PageHeader title="Billing" description="Your plan limits and current usage." />
      <div className="grid max-w-3xl gap-4 sm:grid-cols-2">
        <StatCard label="Bots" value={`${bots} / ${user.maxBots}`} progress={pct(bots, user.maxBots)} />
        <StatCard label="Memory allocated" value={`${formatMb(mem)} / ${formatMb(user.maxMemoryMb)}`} progress={pct(mem, user.maxMemoryMb)} />
      </div>
      <Card className="mt-6 max-w-3xl">
        <CardHeader><CardTitle>Payments</CardTitle></CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          Payment processing is not connected in this build, so there are no invoices or upgrades to show. Your limits are set by an administrator
          (Admin → Users). To sell plans, integrate a provider such as Stripe and update <code>maxBots</code> / <code>maxMemoryMb</code> from its webhooks.
        </CardContent>
      </Card>
    </>
  );
}

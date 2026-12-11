import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { agentConnected } from "@/lib/nodes";
import { RUNTIMES } from "@/lib/bots";
import { PageHeader } from "@/components/page";
import { Card, CardContent } from "@/components/ui/card";
import { JsonForm } from "@/components/json-form";
import { formatMb } from "@/lib/utils";

export default async function NewBot() {
  await requireUser();
  const [settings, nodes, alloc] = await Promise.all([
    getSettings(),
    prisma.node.findMany({ where: { mode: "ACTIVE" }, orderBy: { name: "asc" } }),
    prisma.botAllocation.groupBy({ by: ["nodeId"], _sum: { memoryMb: true } }),
  ]);
  const committed = new Map(alloc.map((a) => [a.nodeId, a._sum.memoryMb ?? 0]));
  // Only nodes that are enabled, not in maintenance, and whose agent is connected can be selected.
  const available = nodes
    .filter((n) => agentConnected(n))
    .map((n) => ({ value: n.id, label: `${n.name} - ${n.location} (${formatMb(n.totalRamMb - (committed.get(n.id) ?? 0))} free)` }));
  const blocked = settings.maintenanceMode ? "The platform is in maintenance mode." : !settings.deploymentsEnabled ? "New deployments are temporarily disabled." : available.length === 0 ? "No nodes are available right now. Please try again shortly." : null;

  return (
    <>
      <PageHeader title="Create bot" description="Choose where it runs and how much memory it gets." />
      <Card className="max-w-xl">
        <CardContent className="pt-5">
          {blocked ? <p className="text-sm text-muted-foreground">{blocked}</p> : (
            <JsonForm action="/api/bots" submit="Create bot" redirectTo="/bots/{id}" fields={[
              { name: "name", label: "Bot name", required: true, placeholder: "my-discord-bot" },
              { name: "nodeId", label: "Node", type: "select", options: available, required: true },
              { name: "runtime", label: "Runtime", type: "select", defaultValue: "NODEJS_20", options: Object.entries(RUNTIMES).map(([value, r]) => ({ value, label: r.label })) },
              { name: "memoryMb", label: "Memory limit (MB)", type: "number", defaultValue: 256, required: true, hint: "Between 128 and 16384. Counts against your account quota." },
            ]} />
          )}
        </CardContent>
      </Card>
    </>
  );
}

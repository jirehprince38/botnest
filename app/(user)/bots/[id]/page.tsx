import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getOwnedBot, RUNTIMES } from "@/lib/bots";
import { decrypt } from "@/lib/crypto";
import { HttpError } from "@/lib/api";
import { PageHeader, StatCard } from "@/components/page";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { BotControls } from "@/components/bot-controls";
import { JsonForm } from "@/components/json-form";
import { ApiButton } from "@/components/api-button";
import { AutoRefresh } from "@/components/auto-refresh";
import { pct } from "@/lib/utils";

export default async function BotPage({ params }: { params: { id: string } }) {
  const user = await requireUser();
  const bot = await getOwnedBot(params.id, user).catch((e) => { if (e instanceof HttpError) return null; throw e; });
  if (!bot) notFound();
  const env = bot.envEncrypted ? Object.entries(JSON.parse(decrypt(bot.envEncrypted)) as Record<string, string>).map(([k, v]) => `${k}=${v}`).join("\n") : "";
  const mem = bot.allocation?.memoryMb ?? 0;

  return (
    <>
      <AutoRefresh ms={5000} />
      <PageHeader title={bot.name} description={`${RUNTIMES[bot.runtime].label} on ${bot.node.name} (${bot.node.location})`}
        actions={<><StatusBadge status={bot.status} /><BotControls botId={bot.id} status={bot.status} /></>} />
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatCard label="CPU" value={`${bot.cpuPercent.toFixed(1)}%`} sub={`Limit ${bot.allocation?.cpuLimit.toFixed(2)} cores`} />
        <StatCard label="Memory" value={`${Math.round(bot.memoryUsageMb)} MB`} sub={`of ${mem} MB`} progress={pct(bot.memoryUsageMb, mem)} />
        <StatCard label="Quick links" value={<span className="flex gap-2 text-sm">
          <Link className={buttonVariants({ variant: "secondary", size: "sm" })} href={`/console?bot=${bot.id}`}>Console</Link>
          <Link className={buttonVariants({ variant: "secondary", size: "sm" })} href={`/files?bot=${bot.id}`}>Files</Link>
          <Link className={buttonVariants({ variant: "secondary", size: "sm" })} href={`/backups?bot=${bot.id}`}>Backups</Link>
        </span>} />
      </div>
      <Card className="mb-6 max-w-2xl">
        <CardHeader><CardTitle>Settings</CardTitle></CardHeader>
        <CardContent>
          <JsonForm action={`/api/bots/${bot.id}`} method="PATCH" submit="Save settings" fields={[
            { name: "name", label: "Name", defaultValue: bot.name },
            { name: "startupFile", label: "Startup file", defaultValue: bot.startupFile, hint: "Run with `node <file>`. If package.json exists, dependencies are installed on each start." },
            { name: "env", label: "Environment variables", type: "textarea", defaultValue: env, allowEmpty: true, placeholder: "DISCORD_TOKEN=...", hint: "One KEY=value per line. Stored encrypted. Applied on next start." },
          ]} />
        </CardContent>
      </Card>
      <Card className="max-w-2xl border-destructive/30">
        <CardHeader><CardTitle>Danger zone</CardTitle></CardHeader>
        <CardContent className="flex items-center justify-between gap-4">
          <p className="text-sm text-muted-foreground">Deleting a bot permanently removes its container and files.</p>
          <ApiButton url={`/api/bots/${bot.id}`} method="DELETE" label="Delete bot" variant="destructive" redirectTo="/bots" confirm={`Delete ${bot.name}? This cannot be undone.`} />
        </CardContent>
      </Card>
    </>
  );
}

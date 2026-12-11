import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/badge";

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function StatCard({ label, value, sub, progress }: { label: string; value: React.ReactNode; sub?: React.ReactNode; progress?: number }) {
  return (
    <Card className="animate-rise p-4">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="mt-1.5 text-2xl font-semibold tabular-nums">{value}</div>
      {progress !== undefined && <Progress value={progress} className="mt-3" />}
      {sub && <div className="mt-2 text-xs text-muted-foreground">{sub}</div>}
    </Card>
  );
}

export function Banners({
  settings,
  announcements,
}: {
  settings: { maintenanceMode: boolean; hostingStatus: string; statusMessage: string };
  announcements: { id: string; title: string; body: string; level: string }[];
}) {
  const tone = (l: string) =>
    l === "CRITICAL" ? "border-destructive/40 bg-destructive/10" : l === "WARNING" ? "border-warning/40 bg-warning/10" : "border-primary/40 bg-primary/10";
  return (
    <div className="mb-6 space-y-2">
      {settings.maintenanceMode && <div className="rounded-md border border-warning/40 bg-warning/10 px-4 py-2.5 text-sm">Maintenance mode is on. Only administrators can sign in or start bots.</div>}
      {settings.hostingStatus !== "OPERATIONAL" && (
        <div className="rounded-md border border-warning/40 bg-warning/10 px-4 py-2.5 text-sm">
          Hosting status: <b>{settings.hostingStatus.toLowerCase()}</b>
          {settings.statusMessage ? ` - ${settings.statusMessage}` : ""}
        </div>
      )}
      {announcements.map((a) => (
        <div key={a.id} className={`rounded-md border px-4 py-2.5 text-sm ${tone(a.level)}`}>
          <b>{a.title}</b> <span className="text-muted-foreground">{a.body}</span>
        </div>
      ))}
    </div>
  );
}

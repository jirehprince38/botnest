import { cn } from "@/lib/utils";

const tones = {
  green: "bg-success/15 text-success border-success/30",
  red: "bg-destructive/15 text-destructive border-destructive/30",
  yellow: "bg-warning/15 text-warning border-warning/30",
  blue: "bg-primary/15 text-primary border-primary/30",
  gray: "bg-muted text-muted-foreground border-border",
};
export type Tone = keyof typeof tones;

export const Badge = ({ tone = "gray", children, className }: { tone?: Tone; children: React.ReactNode; className?: string }) => (
  <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium", tones[tone], className)}>
    <span className="h-1.5 w-1.5 rounded-full bg-current" />
    {children}
  </span>
);

const map: Record<string, Tone> = {
  RUNNING: "green", ONLINE: "green", ACTIVE: "green", OPERATIONAL: "green", SUCCEEDED: "green",
  STARTING: "blue", STOPPING: "yellow", MAINTENANCE: "yellow", DEGRADED: "yellow", DELIVERED: "blue", PENDING: "yellow",
  CRASHED: "red", ERROR: "red", OFFLINE: "red", SUSPENDED: "red", OUTAGE: "red", FAILED: "red", DELETING: "red",
  STOPPED: "gray", CREATED: "gray", DISABLED: "gray",
};
export const StatusBadge = ({ status }: { status: string }) => (
  <Badge tone={map[status] ?? "gray"}>{status.charAt(0) + status.slice(1).toLowerCase()}</Badge>
);

export function Progress({ value, className }: { value: number; className?: string }) {
  const tone = value >= 90 ? "bg-destructive" : value >= 70 ? "bg-warning" : "bg-primary";
  return (
    <div className={cn("h-1.5 w-full overflow-hidden rounded-full bg-muted", className)}>
      <div className={cn("h-full rounded-full transition-all duration-500", tone)} style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
    </div>
  );
}

import Link from "next/link";
import { cn } from "@/lib/utils";

export function BotPicker({ bots, basePath, current }: { bots: { id: string; name: string }[]; basePath: string; current?: string }) {
  return (
    <div className="mb-5 flex flex-wrap gap-2">
      {bots.map((b) => (
        <Link key={b.id} href={`${basePath}?bot=${b.id}`} className={cn("rounded-md border px-3 py-1.5 text-sm transition-colors", b.id === current ? "border-primary bg-primary/15" : "text-muted-foreground hover:bg-accent hover:text-foreground")}>
          {b.name}
        </Link>
      ))}
    </div>
  );
}

export function NoBots() {
  return (
    <div className="rounded-lg border border-dashed p-10 text-center text-sm text-muted-foreground">
      You don&apos;t have any bots yet. <Link href="/bots/new" className="text-primary hover:underline">Create your first bot</Link>.
    </div>
  );
}

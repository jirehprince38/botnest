import { Boxes } from "lucide-react";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-sm animate-rise">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-primary text-primary-foreground"><Boxes className="h-5 w-5" /></div>
          <div className="text-lg font-semibold tracking-wide">BOTNEST</div>
          <div className="text-sm text-muted-foreground">Your Bots. Your Infrastructure.</div>
        </div>
        <div className="rounded-lg border bg-card p-6">{children}</div>
      </div>
    </main>
  );
}

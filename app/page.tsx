import Link from "next/link";
import { redirect } from "next/navigation";
import { Boxes, Server, ShieldCheck, Terminal } from "lucide-react";
import { getUser } from "@/lib/auth";
import { buttonVariants } from "@/components/ui/button";

export default async function Home() {
  if (await getUser()) redirect("/dashboard");
  const features = [
    { icon: Terminal, title: "Live console", text: "Stream stdout and stderr from your bot as it runs." },
    { icon: Server, title: "Multiple nodes", text: "Pick the location you deploy to. Each node reports its own health." },
    { icon: ShieldCheck, title: "Isolated runtimes", text: "Every bot runs in its own Docker container with hard CPU and memory limits." },
  ];
  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col px-6">
      <header className="flex h-16 items-center justify-between">
        <div className="flex items-center gap-2 font-semibold tracking-wide"><Boxes className="h-5 w-5 text-primary" /> BOTNEST</div>
        <div className="flex gap-2">
          <Link href="/login" className={buttonVariants({ variant: "ghost" })}>Sign in</Link>
          <Link href="/register" className={buttonVariants()}>Create account</Link>
        </div>
      </header>
      <section className="py-24">
        <h1 className="max-w-2xl text-5xl font-semibold tracking-tight">Your Bots. Your Infrastructure.</h1>
        <p className="mt-5 max-w-xl text-lg text-muted-foreground">Deploy Node.js bots to dedicated nodes, watch their output live, and manage files and backups from one panel.</p>
        <Link href="/register" className={buttonVariants({ size: "default", className: "mt-8" })}>Deploy your first bot</Link>
      </section>
      <section className="grid gap-4 pb-20 sm:grid-cols-3">
        {features.map((f) => (
          <div key={f.title} className="rounded-lg border bg-card p-5">
            <f.icon className="mb-3 h-5 w-5 text-primary" />
            <h3 className="font-medium">{f.title}</h3>
            <p className="mt-1 text-sm text-muted-foreground">{f.text}</p>
          </div>
        ))}
      </section>
    </main>
  );
}

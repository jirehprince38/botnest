"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { Archive, Bot, Boxes, CreditCard, FolderOpen, Gauge, LayoutDashboard, LogOut, Megaphone, Menu, Network, PlusCircle, ScrollText, Server, Settings, Shield, SlidersHorizontal, Terminal, Users, X, Container } from "lucide-react";
import { cn } from "@/lib/utils";

const icons = { LayoutDashboard, Bot, PlusCircle, Terminal, FolderOpen, Archive, Settings, CreditCard, Users, Server, Container, Network, Gauge, ScrollText, Megaphone, SlidersHorizontal, Shield, Boxes };
export type NavItem = { href: string; label: string; icon: keyof typeof icons; exact?: boolean };

export function Shell({ items, user, panel, switchTo, children }: {
  items: NavItem[];
  user: { name: string; email: string };
  panel: "Customer" | "Admin";
  switchTo?: { href: string; label: string };
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  const nav = (
    <>
      <div className="flex h-14 items-center gap-2.5 border-b px-5">
        <div className="flex h-7 w-7 items-center justify-center rounded-md bg-primary text-primary-foreground"><Boxes className="h-4 w-4" /></div>
        <div className="leading-tight">
          <div className="text-sm font-semibold tracking-wide">BOTNEST</div>
          <div className="text-[11px] text-muted-foreground">{panel} panel</div>
        </div>
      </div>
      <nav className="flex-1 space-y-0.5 overflow-y-auto p-3">
        {items.map((it) => {
          const Icon = icons[it.icon];
          const active = it.exact ? pathname === it.href : pathname === it.href || pathname.startsWith(it.href + "/");
          return (
            <Link key={it.href} href={it.href} onClick={() => setOpen(false)}
              className={cn("flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors", active ? "bg-primary/15 text-foreground" : "text-muted-foreground hover:bg-accent hover:text-foreground")}>
              <Icon className={cn("h-4 w-4", active && "text-primary")} />
              {it.label}
            </Link>
          );
        })}
      </nav>
      <div className="space-y-2 border-t p-3">
        {switchTo && (
          <Link href={switchTo.href} className="flex items-center gap-3 rounded-md px-3 py-2 text-sm text-muted-foreground hover:bg-accent hover:text-foreground">
            <Shield className="h-4 w-4" /> {switchTo.label}
          </Link>
        )}
        <div className="flex items-center justify-between gap-2 rounded-md px-3 py-1.5">
          <div className="min-w-0">
            <div className="truncate text-sm font-medium">{user.name}</div>
            <div className="truncate text-xs text-muted-foreground">{user.email}</div>
          </div>
          <button onClick={logout} title="Sign out" className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"><LogOut className="h-4 w-4" /></button>
        </div>
      </div>
    </>
  );

  return (
    <div className="min-h-screen lg:flex">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r bg-card lg:flex">{nav}</aside>
      <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b bg-card px-4 lg:hidden">
        <div className="flex items-center gap-2 font-semibold"><Boxes className="h-5 w-5 text-primary" /> BOTNEST</div>
        <button onClick={() => setOpen(true)} aria-label="Open menu"><Menu className="h-5 w-5" /></button>
      </header>
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/60" onClick={() => setOpen(false)} />
          <aside className="relative flex h-full w-64 flex-col bg-card">
            <button className="absolute right-3 top-4" onClick={() => setOpen(false)} aria-label="Close menu"><X className="h-4 w-4" /></button>
            {nav}
          </aside>
        </div>
      )}
      <main className="min-w-0 flex-1 lg:pl-60">
        <div className="mx-auto max-w-6xl p-4 sm:p-6 lg:p-8">{children}</div>
      </main>
    </div>
  );
}

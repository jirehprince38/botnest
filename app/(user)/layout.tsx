import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { Shell, type NavItem } from "@/components/shell";
import { Banners } from "@/components/page";

export const dynamic = "force-dynamic";

const items: NavItem[] = [
  { href: "/dashboard", label: "Overview", icon: "LayoutDashboard", exact: true },
  { href: "/bots", label: "My Bots", icon: "Bot", exact: true },
  { href: "/bots/new", label: "Create Bot", icon: "PlusCircle" },
  { href: "/console", label: "Console", icon: "Terminal" },
  { href: "/files", label: "File Manager", icon: "FolderOpen" },
  { href: "/backups", label: "Backups", icon: "Archive" },
  { href: "/settings", label: "Account Settings", icon: "Settings" },
  { href: "/billing", label: "Billing", icon: "CreditCard" },
];

export default async function UserLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const [settings, announcements] = await Promise.all([
    getSettings(),
    prisma.announcement.findMany({ where: { active: true }, orderBy: { createdAt: "desc" }, take: 3 }),
  ]);
  return (
    <Shell items={items} user={user} panel="Customer" switchTo={user.role === "ADMIN" ? { href: "/admin", label: "Admin panel" } : undefined}>
      <Banners settings={settings} announcements={announcements} />
      {children}
    </Shell>
  );
}

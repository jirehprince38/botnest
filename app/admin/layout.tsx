import { requireAdminPage } from "@/lib/auth";
import { Shell, type NavItem } from "@/components/shell";

export const dynamic = "force-dynamic";

const items: NavItem[] = [
  { href: "/admin", label: "Dashboard", icon: "LayoutDashboard", exact: true },
  { href: "/admin/users", label: "Users", icon: "Users" },
  { href: "/admin/nodes", label: "Nodes", icon: "Network" },
  { href: "/admin/servers", label: "Servers", icon: "Server" },
  { href: "/admin/bots", label: "Bot Instances", icon: "Bot" },
  { href: "/admin/allocations", label: "Allocations", icon: "Container" },
  { href: "/admin/resources", label: "Resources", icon: "Gauge" },
  { href: "/admin/logs", label: "Activity Logs", icon: "ScrollText" },
  { href: "/admin/announcements", label: "Announcements", icon: "Megaphone" },
  { href: "/admin/settings", label: "Settings", icon: "SlidersHorizontal" },
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireAdminPage(); // server-side admin check on every admin page render
  return (
    <Shell items={items} user={user} panel="Admin" switchTo={{ href: "/dashboard", label: "Customer panel" }}>
      {children}
    </Shell>
  );
}

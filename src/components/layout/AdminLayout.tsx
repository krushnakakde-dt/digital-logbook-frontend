import { BarChart3, ClipboardCheck, ClipboardList, FileUp, LayoutDashboard, Users } from "lucide-react";
import { Outlet } from "react-router-dom";
import type { Me } from "@/api/hooks/auth";
import { AppShell, type NavGroup } from "./AppShell";

const groups: NavGroup[] = [
  { items: [{ to: "/admin", label: "Overview", icon: LayoutDashboard, end: true }] },
  {
    title: "Design",
    items: [
      { to: "/admin/logsheets", label: "Logsheets", icon: ClipboardList, also: "/admin/versions" },
      { to: "/admin/import", label: "Import", icon: FileUp },
    ],
  },
  {
    title: "Data",
    items: [
      { to: "/admin/entries", label: "Entries", icon: ClipboardCheck },
      { to: "/admin/reports", label: "Reports", icon: BarChart3 },
    ],
  },
  { title: "Settings", items: [{ to: "/admin/users", label: "Users", icon: Users }] },
];

/** Desktop layout for the admin. */
export function AdminLayout({ me }: { me: Me }) {
  return (
    <AppShell me={me} subtitle="Admin console" groups={groups}>
      <Outlet />
    </AppShell>
  );
}

import { BarChart3, ClipboardCheck, ClipboardList, FileUp, LayoutDashboard, Users } from "lucide-react";
import { NavLink, Outlet } from "react-router-dom";
import type { Me } from "@/api/hooks/auth";
import { cn } from "@/lib/utils";
import { UserMenu } from "./UserMenu";

const nav = [
  { to: "/admin", label: "Overview", icon: LayoutDashboard, end: true },
  { to: "/admin/logsheets", label: "Logsheets", icon: ClipboardList, end: false },
  { to: "/admin/import", label: "Import", icon: FileUp, end: false },
  { to: "/admin/entries", label: "Entries", icon: ClipboardCheck, end: false },
  { to: "/admin/reports", label: "Reports", icon: BarChart3, end: false },
  { to: "/admin/users", label: "Users", icon: Users, end: false },
];

/** Desktop layout for the admin: sidebar on the left, page on the right. */
export function AdminLayout({ me }: { me: Me }) {
  return (
    <div className="flex min-h-screen">
      <aside className="flex w-56 shrink-0 flex-col border-r bg-muted/40">
        <div className="px-5 py-4 text-lg font-semibold">Logsheet</div>
        <nav className="flex flex-col gap-1 px-3">
          {nav.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  "flex items-center gap-2 rounded-md px-3 py-2 text-sm hover:bg-accent",
                  isActive && "bg-accent font-medium",
                )
              }
            >
              <item.icon className="size-4" />
              {item.label}
            </NavLink>
          ))}
        </nav>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 items-center justify-end border-b px-6">
          <UserMenu me={me} />
        </header>
        <main className="flex-1 p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

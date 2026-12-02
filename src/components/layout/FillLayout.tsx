import { ClipboardList, Home } from "lucide-react";
import { NavLink, Outlet } from "react-router-dom";
import type { Me } from "@/api/hooks/auth";
import { cn } from "@/lib/utils";
import { UserMenu } from "./UserMenu";

const nav = [
  { to: "/fill", label: "Home", icon: Home, end: true },
  { to: "/fill/history", label: "My entries", icon: ClipboardList, end: false },
];

/** Layout for operators: a sidebar on the left (menu, name, log out) and big pages on the right. */
export function FillLayout({ me }: { me: Me }) {
  return (
    <div className="flex min-h-screen text-base">
      <aside className="sticky top-0 flex h-screen w-56 shrink-0 flex-col border-r bg-muted/40">
        <div className="px-5 py-5 text-xl font-semibold">Logsheet</div>
        <nav className="flex flex-col gap-1 px-3">
          {nav.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.end}
              className={({ isActive }) =>
                cn("flex items-center gap-3 rounded-lg px-3 py-3 text-base hover:bg-accent", isActive && "bg-accent font-medium")
              }
            >
              <n.icon className="size-5" />
              {n.label}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto border-t p-4">
          <UserMenu me={me} vertical />
        </div>
      </aside>
      <main className="min-w-0 flex-1 p-6">
        <div className="mx-auto w-full max-w-[90rem]">
          <Outlet />
        </div>
      </main>
    </div>
  );
}

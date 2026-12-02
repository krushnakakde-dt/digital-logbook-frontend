import { NavLink, Outlet } from "react-router-dom";
import { cn } from "@/lib/utils";
import type { Me } from "@/api/hooks/auth";
import { UserMenu } from "./UserMenu";

/** Simple layout for operators: big text, no sidebar. Works at 1024 px wide. */
export function FillLayout({ me }: { me: Me }) {
  return (
    <div className="flex min-h-screen flex-col text-base">
      <header className="flex h-16 items-center justify-between border-b px-6">
        <div className="flex items-center gap-6">
          <div className="text-xl font-semibold">Logsheet</div>
          <nav className="flex gap-1">
            {[
              { to: "/fill", label: "Home", end: true },
              { to: "/fill/history", label: "My entries", end: false },
            ].map((n) => (
              <NavLink
                key={n.to}
                to={n.to}
                end={n.end}
                className={({ isActive }) => cn("rounded-md px-3 py-2 text-base hover:bg-muted", isActive && "bg-muted font-medium")}
              >
                {n.label}
              </NavLink>
            ))}
          </nav>
        </div>
        <UserMenu me={me} />
      </header>
      <main className="mx-auto w-full min-w-0 max-w-6xl flex-1 p-6">
        <Outlet />
      </main>
    </div>
  );
}

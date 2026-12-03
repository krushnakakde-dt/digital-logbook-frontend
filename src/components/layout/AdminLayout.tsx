import { BarChart3, ClipboardCheck, ClipboardList, FileUp, LayoutDashboard, Loader2, LogOut, Users } from "lucide-react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useLogout, type Me } from "@/api/hooks/auth";
import { errorMessage } from "@/lib/errors";
import { cn } from "@/lib/utils";
import { TOP_BAR_ACTIONS_ID, TOP_BAR_PATH_ID } from "./TopBarPath";

type NavItem = { to: string; label: string; icon: typeof Users; end?: boolean; also?: string };

const groups: { title?: string; items: NavItem[] }[] = [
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

/** Desktop layout for the admin: sidebar on the left, top bar with the page title, page below. */
export function AdminLayout({ me }: { me: Me }) {
  const { pathname } = useLocation();
  const current = groups
    .flatMap((g) => g.items)
    .find((i) => (i.end ? pathname === i.to : pathname.startsWith(i.to) || (!!i.also && pathname.startsWith(i.also))));
  return (
    <div className="flex h-screen overflow-hidden">
      <aside className="flex w-60 shrink-0 flex-col border-r bg-muted/30">
        <div className="flex h-14 shrink-0 items-center gap-2.5 border-b px-4">
          <div className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <ClipboardList className="size-4" />
          </div>
          <div className="leading-tight">
            <div className="text-sm font-semibold">Logsheet</div>
            <div className="text-xs text-muted-foreground">Admin console</div>
          </div>
        </div>

        <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
          {groups.map((g, gi) => (
            <div key={gi} className="space-y-1">
              {g.title && <div className="px-3 pb-1 text-[11px] font-medium uppercase tracking-wider text-muted-foreground/80">{g.title}</div>}
              {g.items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) => {
                    const on = isActive || (!!item.also && pathname.startsWith(item.also));
                    return cn(
                      "group relative flex items-center gap-2.5 rounded-md px-3 py-2 text-sm transition-colors",
                      on ? "bg-background font-medium text-foreground shadow-sm ring-1 ring-border" : "text-muted-foreground hover:bg-background/60 hover:text-foreground",
                    );
                  }}
                >
                  {({ isActive }) => {
                    const on = isActive || (!!item.also && pathname.startsWith(item.also));
                    return (
                      <>
                        {on && <span className="absolute inset-y-2 left-0 w-0.5 rounded-full bg-primary" />}
                        <item.icon className={cn("size-4", on ? "text-primary" : "text-muted-foreground group-hover:text-foreground")} />
                        {item.label}
                      </>
                    );
                  }}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>

        <UserCard me={me} />
      </aside>

      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center gap-4 border-b px-6">
          {/* Pages put their title or path here. If a page puts nothing, the menu name shows. */}
          <div id={TOP_BAR_PATH_ID} className="peer min-w-0 flex-1 empty:hidden" />
          <h1 className="hidden text-lg font-bold tracking-tight peer-empty:block">{current?.label}</h1>
          <div id={TOP_BAR_ACTIONS_ID} className="ml-auto flex shrink-0 items-center" />
        </header>
        <main className="min-h-0 flex-1 overflow-y-auto p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

/** Who is logged in, and log out. Sits at the bottom of the sidebar. */
function UserCard({ me }: { me: Me }) {
  const logout = useLogout();
  const navigate = useNavigate();
  const name = me.full_name || me.username;
  const initials = name
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  return (
    <div className="flex shrink-0 items-center gap-2.5 border-t p-3">
      <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">{initials}</div>
      <div className="min-w-0 flex-1 leading-tight">
        <div className="truncate text-sm font-medium">{name}</div>
        <div className="text-xs capitalize text-muted-foreground">{me.role}</div>
      </div>
      <button
        title="Log out"
        disabled={logout.isPending}
        className="rounded-md p-2 text-muted-foreground transition-colors hover:bg-background hover:text-foreground disabled:opacity-50"
        onClick={() =>
          logout.mutate(undefined, {
            onSuccess: () => navigate("/login", { replace: true }),
            onError: (e) => toast.error(errorMessage(e)),
          })
        }
      >
        {logout.isPending ? <Loader2 className="size-4 animate-spin" /> : <LogOut className="size-4" />}
      </button>
    </div>
  );
}

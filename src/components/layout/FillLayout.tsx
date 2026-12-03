import { ClipboardList, Home } from "lucide-react";
import { Outlet } from "react-router-dom";
import type { Me } from "@/api/hooks/auth";
import { AppShell, type NavGroup } from "./AppShell";

const groups: NavGroup[] = [
  {
    items: [
      { to: "/fill", label: "Home", icon: Home, end: true, also: "/fill/entries" },
      { to: "/fill/history", label: "My entries", icon: ClipboardList },
    ],
  },
];

/** Layout for operators: the same frame as the admin, with a bigger menu and text. */
export function FillLayout({ me }: { me: Me }) {
  return (
    <AppShell me={me} subtitle="Operator" groups={groups} large>
      <div className="mx-auto w-full max-w-[90rem] text-sm">
        <Outlet />
      </div>
    </AppShell>
  );
}

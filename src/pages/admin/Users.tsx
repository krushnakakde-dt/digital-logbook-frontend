import { KeyRound, Pencil, Plus, Search } from "lucide-react";
import { useDeferredValue, useState } from "react";
import { useMachines } from "@/api/hooks/masters";
import { useUsers, type User } from "@/api/hooks/users";
import { ErrorBox } from "@/components/ErrorBox";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDateTime } from "@/lib/time";
import { ResetPasswordDialog } from "./users/ResetPasswordDialog";
import { UserDialog } from "./users/UserDialog";
import { TopBarPath } from "@/components/layout/TopBarPath";

/** Admin: list, add and edit users. */
export default function Users() {
  const [search, setSearch] = useState("");
  const [showInactive, setShowInactive] = useState(false);
  const q = useDeferredValue(search.trim());
  const users = useUsers(q, showInactive);
  const machines = useMachines({ includeInactive: true });
  const machineCode = new Map(machines.data?.map((m) => [m.id, m.code]));

  const [editing, setEditing] = useState<User | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [resetting, setResetting] = useState<User | null>(null);

  const openAdd = () => {
    setEditing(null);
    setDialogOpen(true);
  };
  const openEdit = (u: User) => {
    setEditing(u);
    setDialogOpen(true);
  };

  return (
    <div className="space-y-4">
      <TopBarPath title="Users" details="Who can log in. Operators only see the machines you allow."
        actions={
          <Button onClick={openAdd}>
            <Plus /> Add user
          </Button>
        }
      />
      <div className="flex items-center gap-4">
        <div className="relative w-72">
          <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
          <Input
            placeholder="Search name, username, employee no."
            className="pl-8"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <label className="flex cursor-pointer items-center gap-2 text-sm">
          <Checkbox checked={showInactive} onCheckedChange={(c) => setShowInactive(c === true)} />
          Show inactive
        </label>
      </div>

      {users.isError ? (
        <ErrorBox error={users.error} onRetry={() => users.refetch()} />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Username</TableHead>
              <TableHead>Full name</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Plant</TableHead>
              <TableHead>Employee</TableHead>
              <TableHead>Machines</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Last login</TableHead>
              <TableHead className="w-24" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {users.isPending && (
              <TableRow>
                <TableCell colSpan={9} className="py-8 text-center text-muted-foreground">Loading…</TableCell>
              </TableRow>
            )}
            {users.data?.length === 0 && (
              <TableRow>
                <TableCell colSpan={9} className="py-8 text-center text-muted-foreground">No users found.</TableCell>
              </TableRow>
            )}
            {users.data?.map((u) => (
              <TableRow key={u.id} className={u.active ? "" : "opacity-60"}>
                <TableCell className="font-medium">{u.username}</TableCell>
                <TableCell>{u.full_name}</TableCell>
                <TableCell>
                  <Badge variant={u.role === "admin" ? "default" : "secondary"} className="capitalize">{u.role}</Badge>
                </TableCell>
                <TableCell>{u.plant_code ?? "—"}</TableCell>
                <TableCell>{u.employee_code ? `${u.employee_code} – ${u.employee_name}` : "—"}</TableCell>
                <TableCell className="max-w-48 truncate">
                  {u.role !== "operator"
                    ? "—"
                    : u.machine_ids.length === 0
                      ? <span className="text-muted-foreground">All of plant</span>
                      : u.machine_ids.map((id) => machineCode.get(id) ?? `#${id}`).join(", ")}
                </TableCell>
                <TableCell>
                  <Badge variant={u.active ? "success" : "muted"}>{u.active ? "Active" : "Inactive"}</Badge>
                </TableCell>
                <TableCell className="whitespace-nowrap text-muted-foreground">
                  {u.last_login_at ? formatDateTime(u.last_login_at) : "Never"}
                </TableCell>
                <TableCell>
                  <div className="flex justify-end gap-1">
                    <Button size="icon" variant="ghost" title="Edit" onClick={() => openEdit(u)}>
                      <Pencil />
                    </Button>
                    <Button size="icon" variant="ghost" title="Reset password" onClick={() => setResetting(u)}>
                      <KeyRound />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      <UserDialog user={editing} open={dialogOpen} onOpenChange={setDialogOpen} />
      <ResetPasswordDialog user={resetting} onOpenChange={(o) => !o && setResetting(null)} />
    </div>
  );
}

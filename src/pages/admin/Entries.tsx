import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useSearchParams, Link } from "react-router-dom";
import { useLogsheets } from "@/api/hooks/defs";
import { useSearchEntries, type EntryFilter } from "@/api/hooks/entries";
import { useMachines, usePlants, useShifts } from "@/api/hooks/masters";
import { useUsers } from "@/api/hooks/users";
import { ErrorBox } from "@/components/ErrorBox";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Dropdown } from "@/components/ui/dropdown";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDate, formatDateTime } from "@/lib/time";
import { TopBarPath } from "@/components/layout/TopBarPath";

const PAGE = 50;
const NUM_KEYS = ["plant_id", "logsheet_id", "machine_id", "shift_id", "operator_id"] as const;

/** Admin: find entries. Filters live in the URL, so Back keeps them. */
export default function Entries() {
  const [params, setParams] = useSearchParams();
  const f: EntryFilter = { limit: PAGE, offset: Number(params.get("offset") ?? 0) || 0 };
  for (const k of NUM_KEYS) {
    const v = Number(params.get(k));
    if (v) f[k] = v;
  }
  const status = params.get("status");
  if (status) f.status = status as EntryFilter["status"];
  if (params.get("date_from")) f.date_from = params.get("date_from")!;
  if (params.get("date_to")) f.date_to = params.get("date_to")!;

  const set = (k: string, v: string) => {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v);
    else next.delete(k);
    if (k !== "offset") next.delete("offset");
    if (k === "plant_id") ["logsheet_id", "machine_id", "shift_id"].forEach((x) => next.delete(x));
    setParams(next, { replace: true });
  };

  const plants = usePlants();
  const logsheets = useLogsheets({ plantId: f.plant_id ?? null, includeInactive: true });
  const machines = useMachines({ plantId: f.plant_id ?? null, includeInactive: true });
  const shifts = useShifts({ plantId: f.plant_id ?? null });
  const users = useUsers("", true);
  const res = useSearchEntries(f);
  const total = res.data?.total ?? 0;
  const from = (f.offset ?? 0) + 1;
  const to = Math.min((f.offset ?? 0) + PAGE, total);
  const hasFilter = params.toString().replace(/(^|&)offset=\d+/, "") !== "";

  const sel = (k: string, label: string, opts: { v: string | number; l: string }[], all = "All") => (
    <div className="space-y-1">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      <Dropdown value={params.get(k) ?? ""} onChange={(e) => set(k, e.target.value)}>
        <option value="">{all}</option>
        {opts.map((o) => (
          <option key={o.v} value={o.v}>{o.l}</option>
        ))}
      </Dropdown>
    </div>
  );

  return (
    <div className="space-y-4">
      <TopBarPath title="Entries" details="Logsheets filled by operators, for every machine and shift." />

      <div className="grid grid-cols-4 gap-3 rounded-lg border bg-muted/30 p-3 xl:grid-cols-8">
        {sel("plant_id", "Plant", (plants.data ?? []).map((p) => ({ v: p.id, l: p.code })))}
        {sel("logsheet_id", "Logsheet", (logsheets.data ?? []).map((l) => ({ v: l.id, l: `${l.code} – ${l.name}` })))}
        {sel("machine_id", "Machine", (machines.data ?? []).map((m) => ({ v: m.id, l: m.code })))}
        {sel("shift_id", "Shift", f.plant_id ? (shifts.data ?? []).map((s) => ({ v: s.id, l: s.name })) : [], f.plant_id ? "All" : "Pick a plant")}
        {sel("status", "Status", [
          { v: "submitted", l: "Submitted" },
          { v: "draft", l: "Draft" },
          { v: "reopened", l: "Reopened" },
          { v: "void", l: "Void" },
        ])}
        {sel("operator_id", "Operator", (users.data ?? []).filter((u) => u.role === "operator").map((u) => ({ v: u.id, l: u.full_name || u.username })))}
        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">From</Label>
          <input type="date" className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm" value={params.get("date_from") ?? ""} onChange={(e) => set("date_from", e.target.value)} />
        </div>
        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">To</Label>
          <input type="date" className="h-9 w-full rounded-md border border-input bg-background px-2 text-sm" value={params.get("date_to") ?? ""} onChange={(e) => set("date_to", e.target.value)} />
        </div>
      </div>

      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <span>{res.data ? (total ? `${from}–${to} of ${total}` : "No entries match.") : ""}</span>
        <div className="flex items-center gap-2">
          {hasFilter && (
            <Button size="sm" variant="ghost" onClick={() => setParams(new URLSearchParams(), { replace: true })}>
              <X /> Clear filters
            </Button>
          )}
          <Button size="sm" variant="outline" disabled={(f.offset ?? 0) === 0} onClick={() => set("offset", String(Math.max(0, (f.offset ?? 0) - PAGE)))}>
            <ChevronLeft /> Prev
          </Button>
          <Button size="sm" variant="outline" disabled={to >= total} onClick={() => set("offset", String((f.offset ?? 0) + PAGE))}>
            Next <ChevronRight />
          </Button>
        </div>
      </div>

      {res.isError ? (
        <ErrorBox error={res.error} onRetry={() => res.refetch()} />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>Shift</TableHead>
              <TableHead>Plant</TableHead>
              <TableHead>Machine</TableHead>
              <TableHead>Logsheet</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Operator</TableHead>
              <TableHead>Submitted</TableHead>
              <TableHead>Last change</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {res.isPending && <TableRow><TableCell colSpan={9} className="py-8 text-center text-muted-foreground">Loading…</TableCell></TableRow>}
            {res.data?.rows.map((r) => (
              <TableRow key={r.id} className={r.status === "void" ? "opacity-60" : ""}>
                <TableCell className="whitespace-nowrap">{formatDate(r.entry_date)}</TableCell>
                <TableCell>{r.shift_code}</TableCell>
                <TableCell>{r.plant_code}</TableCell>
                <TableCell>{r.machine_code}</TableCell>
                <TableCell>
                  <Link to={`/admin/entries/${r.id}`} className="font-medium text-primary underline-offset-4 hover:underline">{r.logsheet_name}</Link>
                  <div className="text-xs text-muted-foreground">{r.logsheet_code} · Rev {r.rev}</div>
                </TableCell>
                <TableCell><StatusBadge status={r.status} /></TableCell>
                <TableCell>{r.created_by_name}</TableCell>
                <TableCell className="whitespace-nowrap text-muted-foreground">
                  {r.submitted_at ? <>{formatDateTime(r.submitted_at)}<div className="text-xs">{r.submitted_by_name}</div></> : "—"}
                </TableCell>
                <TableCell className="whitespace-nowrap text-muted-foreground">{formatDateTime(r.updated_at)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );
}

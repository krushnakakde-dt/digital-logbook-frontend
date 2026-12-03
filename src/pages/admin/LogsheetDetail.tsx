import { Copy, Eye, Factory, Info, Layers, Loader2, Pencil, PencilRuler, Settings2 } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { useLogsheet, useNewRevision, useSetLogsheetMachines, useUpdateLogsheet, type LogsheetDetail as Detail, type Version } from "@/api/hooks/defs";
import { useMachines } from "@/api/hooks/masters";
import { ErrorBox } from "@/components/ErrorBox";
import { TopBarPath } from "@/components/layout/TopBarPath";
import { VersionStatus } from "@/components/VersionStatus";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dropdown } from "@/components/ui/dropdown";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { errorMessage } from "@/lib/errors";
import { formatDateTime } from "@/lib/time";
import { cn } from "@/lib/utils";

type Tab = "versions" | "machines" | "details";

/** Admin: one logsheet with tabs for versions, machines and details. */
export default function LogsheetDetail() {
  const id = Number(useParams().id);
  const q = useLogsheet(id);
  const [tab, setTab] = useState<Tab>("versions");
  const newRev = useNewRevision(id);
  const navigate = useNavigate();

  if (q.isError) return <ErrorBox error={q.error} onRetry={() => q.refetch()} />;
  if (q.isPending) return <p className="text-muted-foreground">Loading…</p>;
  const l = q.data;
  const live = l.versions.find((v) => v.id === l.live_version_id);
  const draft = l.versions.find((v) => v.id === l.draft_version_id);
  const current = draft ?? live;

  const startRevision = (from: Version) =>
    newRev.mutate(from.id, {
      onSuccess: (nv) => {
        toast.success(`Rev ${nv.rev} started as a copy of Rev ${from.rev}.`);
        navigate(`/admin/versions/${nv.id}`);
      },
      onError: (e) => toast.error(errorMessage(e)),
    });

  const tabs: { key: Tab; label: string; icon: typeof Layers; count?: number }[] = [
    { key: "versions", label: "Versions", icon: Layers, count: l.versions.length },
    { key: "machines", label: "Machines", icon: Factory, count: l.machine_ids.length },
    { key: "details", label: "Details", icon: Settings2 },
  ];

  return (
    // The title, cards and tabs stay in place. Only the tab content scrolls.
    <div className="flex h-full min-h-0 flex-col gap-6">
      <div className="contents">
        <TopBarPath
          parts={[{ label: "Logsheets", to: "/admin/logsheets" }]}
          title={l.name}
          badge={
            <>
              <Badge variant="outline" className="font-mono">{l.code}</Badge>
              {!l.active && <Badge variant="muted">Inactive</Badge>}
            </>
          }
          details={[`Plant ${l.plant_code}`, l.frequency === "shift" ? "Filled per shift" : "Filled per day", l.process, l.doc_no && `Doc ${l.doc_no}`].filter(Boolean).join(" · ")}
        actions={
          <>
          {draft ? (
            <Button asChild>
              <Link to={`/admin/versions/${draft.id}`}><PencilRuler /> Continue Rev {draft.rev} draft</Link>
            </Button>
          ) : (
            <>
              {live && (
                <Button variant="outline" asChild>
                  <Link to={`/admin/versions/${live.id}`}><Eye /> View live form</Link>
                </Button>
              )}
              {live && (
                <Button disabled={newRev.isPending} onClick={() => startRevision(live)}>
                  {newRev.isPending ? <Loader2 className="animate-spin" /> : <Copy />} New revision
                </Button>
              )}
            </>
          )}
          </>
        }
      />
      </div>

      <div className="grid shrink-0 grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat
          label="Live version"
          value={live ? `Rev ${live.rev}` : "None"}
          note={live?.published_at ? `since ${formatDateTime(live.published_at)}` : "Nothing published yet"}
          tone={live ? "good" : "warn"}
        />
        <Stat
          label="Draft"
          value={draft ? `Rev ${draft.rev}` : "None"}
          note={draft ? `based on ${draft.based_on_rev ? `Rev ${draft.based_on_rev}` : "a new form"}` : "No changes in progress"}
          tone={draft ? "warn" : undefined}
        />
        <Stat label="Forms · fields" value={current ? `${current.form_count} · ${current.field_count}` : "—"} note={draft ? "in the draft" : "in the live version"} />
        <Stat
          label="Machines"
          value={String(l.machine_ids.length)}
          note={l.machine_ids.length ? "use this logsheet" : "Operators cannot fill it yet"}
          tone={l.machine_ids.length ? undefined : "warn"}
          onClick={() => setTab("machines")}
        />
      </div>

      <div className="flex min-h-0 flex-1 flex-col">
        <div className="flex shrink-0 gap-1 border-b">
          {tabs.map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={cn(
                "-mb-px inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium transition-colors",
                tab === t.key ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              <t.icon className="size-4" />
              {t.label}
              {t.count != null && (
                <span className={cn("rounded-full px-1.5 text-xs", tab === t.key ? "bg-primary text-primary-foreground" : "bg-muted")}>{t.count}</span>
              )}
            </button>
          ))}
        </div>
        <div key={tab} className="min-h-0 flex-1 overflow-y-auto pt-5">
          {tab === "versions" && <VersionsTab l={l} onNewRevision={startRevision} busy={newRev.isPending} />}
          {tab === "machines" && <MachinesTab key={l.machine_ids.join(",")} l={l} />}
          {tab === "details" && <DetailsTab key={l.updated_at} l={l} />}
        </div>
      </div>
    </div>
  );
}

/** A small summary card at the top of the page. */
function Stat({ label, value, note, tone, onClick }: { label: string; value: string; note: string; tone?: "good" | "warn"; onClick?: () => void }) {
  const Comp = onClick ? "button" : "div";
  return (
    <Comp
      onClick={onClick}
      className={cn("rounded-lg border bg-card p-4 text-left", onClick && "transition-colors hover:bg-muted/50")}
    >
      <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {tone && <span className={cn("size-1.5 rounded-full", tone === "good" ? "bg-emerald-500" : "bg-amber-500")} />}
        {label}
      </div>
      <div className="mt-1 text-xl font-semibold">{value}</div>
      <div className="truncate text-xs text-muted-foreground">{note}</div>
    </Comp>
  );
}

function VersionsTab({ l, onNewRevision, busy }: { l: Detail; onNewRevision: (v: Version) => void; busy: boolean }) {
  return (
    <div className="space-y-3">
      <p className="flex items-start gap-2 text-sm text-muted-foreground">
        <Info className="mt-0.5 size-4 shrink-0" />
        {l.draft_version_id
          ? "A draft is open. Publish it in the designer to make it live. Operators keep using the live version until then."
          : "A published version cannot change. To change the form, start a new revision. Operators keep using the live version until you publish."}
      </p>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Version</TableHead>
            <TableHead>Forms</TableHead>
            <TableHead>Fields</TableHead>
            <TableHead>Based on</TableHead>
            <TableHead>Created</TableHead>
            <TableHead>Published</TableHead>
            <TableHead />
          </TableRow>
        </TableHeader>
        <TableBody>
          {l.versions.length === 0 && (
            <TableRow><TableCell colSpan={7} className="py-8 text-center text-muted-foreground">No versions yet.</TableCell></TableRow>
          )}
          {l.versions.map((v) => (
            <TableRow key={v.id} className={cn(v.status === "retired" && "text-muted-foreground")}>
              <TableCell>
                <div className="flex items-center gap-3">
                  <span className="whitespace-nowrap font-medium">Rev {v.rev}</span>
                  <VersionStatus status={v.status} />
                </div>
              </TableCell>
              <TableCell className="tabular-nums">{v.form_count}</TableCell>
              <TableCell className="tabular-nums">{v.field_count}</TableCell>
              <TableCell className="whitespace-nowrap">{v.based_on_rev ? `Rev ${v.based_on_rev}` : "—"}</TableCell>
              <TableCell className="whitespace-nowrap text-muted-foreground">{formatDateTime(v.created_at)}</TableCell>
              <TableCell className="whitespace-nowrap text-muted-foreground">{v.published_at ? formatDateTime(v.published_at) : "—"}</TableCell>
              <TableCell>
                <div className="flex justify-end gap-2">
                  {v.status === "draft" ? (
                    <Button size="sm" asChild>
                      <Link to={`/admin/versions/${v.id}`}><Pencil /> Edit draft</Link>
                    </Button>
                  ) : (
                    <Button size="sm" variant="outline" asChild>
                      <Link to={`/admin/versions/${v.id}`}><Eye /> View</Link>
                    </Button>
                  )}
                  {!l.draft_version_id && v.status !== "draft" && (
                    <Button size="sm" variant="ghost" disabled={busy} title={`Start a new draft as a copy of Rev ${v.rev}`} onClick={() => onNewRevision(v)}>
                      <Copy /> Copy to new revision
                    </Button>
                  )}
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function MachinesTab({ l }: { l: Detail }) {
  const machines = useMachines({ plantId: l.plant_id });
  const save = useSetLogsheetMachines(l.id);
  const [picked, setPicked] = useState<number[]>(l.machine_ids);

  if (machines.isError) return <ErrorBox error={machines.error} onRetry={() => machines.refetch()} />;
  if (machines.isPending) return <p className="text-muted-foreground">Loading machines…</p>;

  return (
    <div className="max-w-3xl space-y-4">
      <p className="text-sm text-muted-foreground">Operators see this logsheet only on the machines ticked here.</p>
      {machines.data.length === 0 ? (
        <p>Plant {l.plant_code} has no machines yet. Add them in pgAdmin.</p>
      ) : (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {machines.data.map((m) => (
            <label
              key={m.id}
              className={cn(
                "flex cursor-pointer items-center gap-2 rounded-lg border p-3 text-sm transition-colors hover:bg-muted/50",
                picked.includes(m.id) && "border-primary bg-primary/5",
              )}
            >
              <Checkbox
                checked={picked.includes(m.id)}
                onCheckedChange={(c) => setPicked(c ? [...picked, m.id] : picked.filter((x) => x !== m.id))}
              />
              <span className="font-medium">{m.code}</span>
              <span className="text-muted-foreground">{m.name}</span>
            </label>
          ))}
        </div>
      )}
      <Button
        disabled={save.isPending}
        onClick={() =>
          save.mutate(picked, {
            onSuccess: () => toast.success("Machines saved."),
            onError: (e) => toast.error(errorMessage(e)),
          })
        }
      >
        {save.isPending && <Loader2 className="animate-spin" />} Save machines
      </Button>
    </div>
  );
}

function DetailsTab({ l }: { l: Detail }) {
  const update = useUpdateLogsheet(l.id);
  const [v, setV] = useState({ name: l.name, process: l.process, doc_no: l.doc_no, frequency: l.frequency, active: l.active });
  return (
    <form
      className="max-w-xl space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        update.mutate(v, {
          onSuccess: () => toast.success("Details saved."),
          onError: (err) => toast.error(errorMessage(err)),
        });
      }}
    >
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label>Code</Label>
          <Input value={l.code} disabled />
        </div>
        <div className="space-y-2">
          <Label>Plant</Label>
          <Input value={l.plant_code} disabled />
        </div>
        <div className="col-span-2 space-y-2">
          <Label htmlFor="d-name">Name</Label>
          <Input id="d-name" value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="d-process">Process</Label>
          <Input id="d-process" value={v.process} onChange={(e) => setV({ ...v, process: e.target.value })} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="d-doc">Doc no.</Label>
          <Input id="d-doc" value={v.doc_no} onChange={(e) => setV({ ...v, doc_no: e.target.value })} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="d-freq">Filled</Label>
          <Dropdown id="d-freq" value={v.frequency} onChange={(e) => setV({ ...v, frequency: e.target.value as "shift" | "day" })}>
            <option value="shift">Per shift</option>
            <option value="day">Per day</option>
          </Dropdown>
        </div>
        <label className="flex items-end gap-2 pb-2 text-sm">
          <Checkbox checked={v.active} onCheckedChange={(c) => setV({ ...v, active: c === true })} /> Active
        </label>
      </div>
      <Button type="submit" disabled={update.isPending}>
        {update.isPending && <Loader2 className="animate-spin" />} Save details
      </Button>
    </form>
  );
}

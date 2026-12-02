import { ArrowLeft, Copy, Eye, Loader2, Pencil, PencilRuler } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";
import { useLogsheet, useNewRevision, useSetLogsheetMachines, useUpdateLogsheet, type LogsheetDetail as Detail } from "@/api/hooks/defs";
import { useMachines } from "@/api/hooks/masters";
import { ErrorBox } from "@/components/ErrorBox";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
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

  if (q.isError) return <ErrorBox error={q.error} onRetry={() => q.refetch()} />;
  if (q.isPending) return <p className="text-muted-foreground">Loading…</p>;
  const l = q.data;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <Link to="/admin/logsheets" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" /> Logsheets
        </Link>
        <div className="mt-1 flex items-center gap-3">
          <h1 className="text-2xl font-semibold">{l.code}</h1>
          <span className="text-lg text-muted-foreground">{l.name}</span>
          {!l.active && <Badge variant="muted">Inactive</Badge>}
        </div>
        <p className="text-sm text-muted-foreground">
          Plant {l.plant_code} · {l.frequency === "shift" ? "per shift" : "per day"}
          {l.doc_no && ` · Doc ${l.doc_no}`} · Live: {l.live_rev ? `Rev ${l.live_rev}` : "none"}
        </p>
      </div>
      {l.draft_version_id ? (
        <Button size="lg" asChild>
          <Link to={`/admin/versions/${l.draft_version_id}`}><PencilRuler /> Open designer (Rev {l.draft_rev} draft)</Link>
        </Button>
      ) : l.live_version_id ? (
        <Button size="lg" variant="outline" asChild>
          <Link to={`/admin/versions/${l.live_version_id}`}><Eye /> View Rev {l.live_rev} (live)</Link>
        </Button>
      ) : null}
      </div>

      <div className="flex gap-1 border-b">
        {(["versions", "machines", "details"] as Tab[]).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={cn(
              "-mb-px border-b-2 px-4 py-2 text-sm font-medium capitalize",
              tab === t ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {t}
            {t === "machines" && ` (${l.machine_ids.length})`}
          </button>
        ))}
      </div>

      {tab === "versions" && <VersionsTab l={l} />}
      {tab === "machines" && <MachinesTab key={l.machine_ids.join(",")} l={l} />}
      {tab === "details" && <DetailsTab key={l.updated_at} l={l} />}
    </div>
  );
}

function VersionsTab({ l }: { l: Detail }) {
  const newRev = useNewRevision(l.id);
  const navigate = useNavigate();
  return (
    <div className="space-y-3">
      {!l.draft_version_id && (
        <p className="text-sm text-muted-foreground">
          To change the form, start a new revision from a version. The live version stays as it is until you publish.
        </p>
      )}
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Rev</TableHead>
            <TableHead>Status</TableHead>
            <TableHead>Forms</TableHead>
            <TableHead>Fields</TableHead>
            <TableHead>Based on</TableHead>
            <TableHead>Published</TableHead>
            <TableHead className="w-80" />
          </TableRow>
        </TableHeader>
        <TableBody>
          {l.versions.map((v) => (
            <TableRow key={v.id}>
              <TableCell className="font-medium">Rev {v.rev}</TableCell>
              <TableCell>
                <Badge variant={v.status === "published" ? "success" : v.status === "draft" ? "outline" : "muted"} className="capitalize">
                  {v.status}
                </Badge>
              </TableCell>
              <TableCell>{v.form_count}</TableCell>
              <TableCell>{v.field_count}</TableCell>
              <TableCell>{v.based_on_rev ? `Rev ${v.based_on_rev}` : "—"}</TableCell>
              <TableCell className="text-muted-foreground">{v.published_at ? formatDateTime(v.published_at) : "—"}</TableCell>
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
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={newRev.isPending}
                      onClick={() =>
                        newRev.mutate(v.id, {
                          onSuccess: (nv) => {
                            toast.success(`Rev ${nv.rev} started as a copy of Rev ${v.rev}.`);
                            navigate(`/admin/versions/${nv.id}`);
                          },
                          onError: (e) => toast.error(errorMessage(e)),
                        })
                      }
                    >
                      <Copy /> New revision from Rev {v.rev}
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
    <div className="max-w-2xl space-y-4">
      <p className="text-sm text-muted-foreground">Operators see this logsheet only on the machines ticked here.</p>
      {machines.data.length === 0 ? (
        <p>Plant {l.plant_code} has no machines yet. Add them in pgAdmin.</p>
      ) : (
        <div className="grid grid-cols-2 gap-2 rounded-lg border p-4 sm:grid-cols-3">
          {machines.data.map((m) => (
            <label key={m.id} className="flex cursor-pointer items-center gap-2 text-sm">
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
          <NativeSelect id="d-freq" value={v.frequency} onChange={(e) => setV({ ...v, frequency: e.target.value as "shift" | "day" })}>
            <option value="shift">Per shift</option>
            <option value="day">Per day</option>
          </NativeSelect>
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

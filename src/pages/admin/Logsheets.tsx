import { zodResolver } from "@hookform/resolvers/zod";
import { Ban, ClipboardList, Eye, Factory, Loader2, PencilRuler, Pencil, Plus, RotateCcw, Search } from "lucide-react";
import { useDeferredValue, useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { z } from "zod";
import { useCreateLogsheet, useLogsheets, useUpdateLogsheet, type Logsheet } from "@/api/hooks/defs";
import { usePlants } from "@/api/hooks/masters";
import { ErrorBox } from "@/components/ErrorBox";
import { FieldError } from "@/components/FieldError";
import { VersionStatus } from "@/components/VersionStatus";
import { TopBarPath } from "@/components/layout/TopBarPath";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dropdown } from "@/components/ui/dropdown";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { applyFieldErrors, errorMessage } from "@/lib/errors";
import { cn } from "@/lib/utils";

/** Admin: list, create, edit and deactivate logsheets. Logsheets are never deleted. */
export default function Logsheets() {
  const plants = usePlants();
  const [plantId, setPlantId] = useState<number | null>(null);
  const [search, setSearch] = useState("");
  const q = useDeferredValue(search.trim());
  const [showInactive, setShowInactive] = useState(false);
  const list = useLogsheets({ plantId, q, includeInactive: showInactive });
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Logsheet | null>(null);
  const [toggling, setToggling] = useState<Logsheet | null>(null);
  const navigate = useNavigate();

  const rows = list.data ?? [];
  const drafts = rows.filter((l) => l.draft_version_id).length;
  const noLive = rows.filter((l) => !l.live_version_id).length;
  const stop = (e: React.MouseEvent) => e.stopPropagation();

  return (
    // The title and filters stay in place. Only the table scrolls, under a fixed header row.
    <div className="flex h-full min-h-0 flex-col gap-5">
      <TopBarPath
        title="Logsheets"
        details={
          list.isSuccess
            ? `${rows.length} logsheet${rows.length === 1 ? "" : "s"} · ${drafts} draft${drafts === 1 ? "" : "s"} in progress${noLive ? ` · ${noLive} not published yet` : ""}`
            : "Design the forms operators fill on each machine."
        }
        actions={
          <Button onClick={() => setOpen(true)}>
            <Plus /> New logsheet
          </Button>
        }
      />
      <div className="shrink-0">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative w-80">
          <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
          <Input className="pl-8" placeholder="Search name, code or doc no." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Dropdown className="w-56" value={plantId ?? ""} onChange={(e) => setPlantId(e.target.value ? Number(e.target.value) : null)}>
          <option value="">All plants</option>
          {plants.data?.map((p) => (
            <option key={p.id} value={p.id}>{p.code} – {p.name}</option>
          ))}
        </Dropdown>
        <label className="flex cursor-pointer items-center gap-2 text-sm">
          <Checkbox checked={showInactive} onCheckedChange={(c) => setShowInactive(c === true)} />
          Show inactive
        </label>
      </div>
      </div>

      {list.isError ? (
        <ErrorBox error={list.error} onRetry={() => list.refetch()} />
      ) : (
        <div className="min-h-0 flex-1">
        <Table wrapperClassName="max-h-full">
          <TableHeader className="sticky top-0 z-10 bg-muted shadow-[inset_0_-1px_0_hsl(var(--border))]">
            <TableRow>
              <TableHead>Logsheet</TableHead>
              <TableHead>Plant</TableHead>
              <TableHead>Filled</TableHead>
              <TableHead>Version</TableHead>
              <TableHead>Machines</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-56" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {list.isPending && (
              <TableRow><TableCell colSpan={7} className="py-10 text-center text-muted-foreground">Loading…</TableCell></TableRow>
            )}
            {list.isSuccess && rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={7} className="py-12 text-center">
                  <ClipboardList className="mx-auto mb-2 size-8 text-muted-foreground/60" />
                  <div className="font-medium">{search || plantId ? "No logsheet matches." : "No logsheets yet."}</div>
                  <div className="text-sm text-muted-foreground">{search || plantId ? "Try another search or plant." : 'Click "New logsheet" or use Import.'}</div>
                </TableCell>
              </TableRow>
            )}
            {rows.map((l) => (
              <TableRow
                key={l.id}
                onClick={() => navigate(`/admin/logsheets/${l.id}`)}
                className={cn("group cursor-pointer", !l.active && "opacity-60")}
              >
                <TableCell className="py-3">
                  <Link to={`/admin/logsheets/${l.id}`} onClick={stop} className="font-medium hover:underline">{l.name}</Link>
                  <div className="mt-0.5 flex items-center gap-2 text-xs text-muted-foreground">
                    <span className="font-mono">{l.code}</span>
                    {l.doc_no && <span>· Doc {l.doc_no}</span>}
                    {l.process && <span>· {l.process}</span>}
                  </div>
                </TableCell>
                <TableCell>{l.plant_code}</TableCell>
                <TableCell className="text-muted-foreground">{l.frequency === "shift" ? "Per shift" : "Per day"}</TableCell>
                <TableCell>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {l.live_rev ? <VersionStatus status="published" rev={l.live_rev} /> : <span className="text-sm text-muted-foreground">Not live</span>}
                    {l.draft_rev && <VersionStatus status="draft" rev={l.draft_rev} />}
                  </div>
                </TableCell>
                <TableCell>
                  <span className={cn("inline-flex items-center gap-1.5 tabular-nums", l.machine_count === 0 && "text-amber-700")}>
                    <Factory className="size-4 text-muted-foreground" /> {l.machine_count}
                  </span>
                </TableCell>
                <TableCell>
                  <span className="inline-flex items-center gap-1.5 text-sm">
                    <span className={cn("size-1.5 rounded-full", l.active ? "bg-emerald-500" : "bg-muted-foreground/50")} />
                    {l.active ? "Active" : "Inactive"}
                  </span>
                </TableCell>
                <TableCell onClick={stop}>
                  <div className="flex items-center justify-end gap-1">
                    {l.draft_version_id ? (
                      <Button size="sm" variant="outline" asChild title={`Design Rev ${l.draft_rev} (draft): add forms and fields`}>
                        <Link to={`/admin/versions/${l.draft_version_id}`}><PencilRuler /> Design draft</Link>
                      </Button>
                    ) : l.live_version_id ? (
                      <Button size="sm" variant="ghost" asChild title={`View Rev ${l.live_rev} (live). To change it, start a new revision.`}>
                        <Link to={`/admin/versions/${l.live_version_id}`}><Eye /> View form</Link>
                      </Button>
                    ) : null}
                    <div className="flex opacity-50 transition-opacity group-hover:opacity-100">
                      <Button size="icon" variant="ghost" title="Edit details" onClick={() => setEditing(l)}>
                        <Pencil />
                      </Button>
                      {l.active ? (
                        <Button size="icon" variant="ghost" title="Deactivate" className="hover:text-destructive" onClick={() => setToggling(l)}>
                          <Ban />
                        </Button>
                      ) : (
                        <Button size="icon" variant="ghost" title="Activate again" onClick={() => setToggling(l)}>
                          <RotateCcw />
                        </Button>
                      )}
                    </div>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        </div>
      )}
      <NewLogsheetDialog open={open} onOpenChange={setOpen} />
      <EditLogsheetDialog logsheet={editing} onClose={() => setEditing(null)} />
      <ToggleActiveDialog logsheet={toggling} onClose={() => setToggling(null)} />
    </div>
  );
}

const schema = z.object({
  code: z.string().trim().min(2, "Use at least 2 characters."),
  name: z.string().trim().min(1, "Enter a name."),
  plant_id: z.string().min(1, "Choose a plant."),
  process: z.string().trim(),
  doc_no: z.string().trim(),
  frequency: z.enum(["shift", "day"]),
});
type Values = z.infer<typeof schema>;

function NewLogsheetDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>{open && <NewLogsheetForm onDone={() => onOpenChange(false)} />}</DialogContent>
    </Dialog>
  );
}

function NewLogsheetForm({ onDone }: { onDone: () => void }) {
  const plants = usePlants();
  const create = useCreateLogsheet();
  const navigate = useNavigate();
  const [formError, setFormError] = useState<string | null>(null);
  const { register, handleSubmit, setError, formState: { errors } } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { code: "", name: "", plant_id: "", process: "", doc_no: "", frequency: "shift" },
  });

  const onSubmit = handleSubmit((v) => {
    setFormError(null);
    create.mutate(
      { ...v, plant_id: Number(v.plant_id) },
      {
        onSuccess: (l) => {
          toast.success(`${l.code} created with draft Rev 1.`);
          onDone();
          navigate(`/admin/logsheets/${l.id}`);
        },
        onError: (err) => {
          if (!applyFieldErrors(err, setError, ["code", "name", "plant_id", "process", "doc_no", "frequency"])) setFormError(errorMessage(err));
        },
      },
    );
  });

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <DialogHeader>
        <DialogTitle>New logsheet</DialogTitle>
        <DialogDescription>It starts with an empty draft, Rev 1.</DialogDescription>
      </DialogHeader>
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="code">Code</Label>
          <Input id="code" placeholder="LDC-RBD" className="uppercase" aria-invalid={!!errors.code} {...register("code")} />
          <FieldError message={errors.code?.message} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="plant_id">Plant</Label>
          <Dropdown id="plant_id" aria-invalid={!!errors.plant_id} {...register("plant_id")}>
            <option value="">— Choose —</option>
            {plants.data?.map((p) => (
              <option key={p.id} value={p.id}>{p.code} – {p.name}</option>
            ))}
          </Dropdown>
          <FieldError message={errors.plant_id?.message} />
        </div>
        <div className="col-span-2 space-y-2">
          <Label htmlFor="name">Name</Label>
          <Input id="name" placeholder="Rod Breakdown" aria-invalid={!!errors.name} {...register("name")} />
          <FieldError message={errors.name?.message} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="process">Process</Label>
          <Input id="process" placeholder="RBD" {...register("process")} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="doc_no">Doc no.</Label>
          <Input id="doc_no" {...register("doc_no")} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="frequency">Filled</Label>
          <Dropdown id="frequency" {...register("frequency")}>
            <option value="shift">Per shift</option>
            <option value="day">Per day</option>
          </Dropdown>
        </div>
      </div>
      {formError && <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{formError}</p>}
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>Cancel</Button>
        <Button type="submit" disabled={create.isPending}>
          {create.isPending && <Loader2 className="animate-spin" />}
          Create
        </Button>
      </DialogFooter>
    </form>
  );
}

/** Edit name, process, doc no. and frequency. Code and plant never change. */
function EditLogsheetDialog({ logsheet, onClose }: { logsheet: Logsheet | null; onClose: () => void }) {
  return (
    <Dialog open={!!logsheet} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>{logsheet && <EditLogsheetForm key={logsheet.id} l={logsheet} onDone={onClose} />}</DialogContent>
    </Dialog>
  );
}

const editSchema = z.object({
  name: z.string().trim().min(1, "Enter a name."),
  process: z.string().trim(),
  doc_no: z.string().trim(),
  frequency: z.enum(["shift", "day"]),
});
type EditValues = z.infer<typeof editSchema>;

function EditLogsheetForm({ l, onDone }: { l: Logsheet; onDone: () => void }) {
  const update = useUpdateLogsheet(l.id);
  const [formError, setFormError] = useState<string | null>(null);
  const { register, handleSubmit, setError, formState: { errors } } = useForm<EditValues>({
    resolver: zodResolver(editSchema),
    defaultValues: { name: l.name, process: l.process, doc_no: l.doc_no, frequency: l.frequency },
  });

  const onSubmit = handleSubmit((v) => {
    setFormError(null);
    update.mutate(
      { ...v, active: l.active },
      {
        onSuccess: () => {
          toast.success(`${l.code} saved.`);
          onDone();
        },
        onError: (err) => {
          if (!applyFieldErrors(err, setError, ["name", "process", "doc_no", "frequency"])) setFormError(errorMessage(err));
        },
      },
    );
  });

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <DialogHeader>
        <DialogTitle>Edit {l.code}</DialogTitle>
        <DialogDescription>The code and plant cannot change. To change forms and fields, open the logsheet and edit its draft.</DialogDescription>
      </DialogHeader>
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
          <Label htmlFor="e-name">Name</Label>
          <Input id="e-name" autoFocus aria-invalid={!!errors.name} {...register("name")} />
          <FieldError message={errors.name?.message} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="e-process">Process</Label>
          <Input id="e-process" {...register("process")} />
          <FieldError message={errors.process?.message} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="e-doc">Doc no.</Label>
          <Input id="e-doc" {...register("doc_no")} />
          <FieldError message={errors.doc_no?.message} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="e-freq">Filled</Label>
          <Dropdown id="e-freq" {...register("frequency")}>
            <option value="shift">Per shift</option>
            <option value="day">Per day</option>
          </Dropdown>
        </div>
      </div>
      {formError && <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{formError}</p>}
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>Cancel</Button>
        <Button type="submit" disabled={update.isPending}>
          {update.isPending && <Loader2 className="animate-spin" />}
          Save
        </Button>
      </DialogFooter>
    </form>
  );
}

/** Deactivate (hide from operators) or activate again. Nothing is deleted. */
function ToggleActiveDialog({ logsheet, onClose }: { logsheet: Logsheet | null; onClose: () => void }) {
  return (
    <Dialog open={!!logsheet} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">{logsheet && <ToggleActive key={logsheet.id} l={logsheet} onDone={onClose} />}</DialogContent>
    </Dialog>
  );
}

function ToggleActive({ l, onDone }: { l: Logsheet; onDone: () => void }) {
  const update = useUpdateLogsheet(l.id);
  const deactivate = l.active;
  const go = () =>
    update.mutate(
      { name: l.name, process: l.process, doc_no: l.doc_no, frequency: l.frequency, active: !deactivate },
      {
        onSuccess: () => {
          toast.success(deactivate ? `${l.code} deactivated.` : `${l.code} is active again.`);
          onDone();
        },
        onError: (e) => toast.error(errorMessage(e)),
      },
    );
  return (
    <div className="space-y-4">
      <DialogHeader>
        <DialogTitle>{deactivate ? `Deactivate ${l.code}?` : `Activate ${l.code} again?`}</DialogTitle>
        <DialogDescription>
          {deactivate
            ? "Operators will no longer see this logsheet. Nothing is deleted: its versions and filled entries stay, and you can activate it again later (tick \"Show inactive\")."
            : "Operators on its machines will see this logsheet again."}
        </DialogDescription>
      </DialogHeader>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>Cancel</Button>
        <Button type="button" variant={deactivate ? "destructive" : "default"} disabled={update.isPending} onClick={go}>
          {update.isPending && <Loader2 className="animate-spin" />}
          {deactivate ? "Deactivate" : "Activate"}
        </Button>
      </DialogFooter>
    </div>
  );
}

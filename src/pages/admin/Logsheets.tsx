import { zodResolver } from "@hookform/resolvers/zod";
import { Ban, Eye, Loader2, PencilRuler, Pencil, Plus, RotateCcw, Search } from "lucide-react";
import { useDeferredValue, useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { z } from "zod";
import { useCreateLogsheet, useLogsheets, useUpdateLogsheet, type Logsheet } from "@/api/hooks/defs";
import { usePlants } from "@/api/hooks/masters";
import { ErrorBox } from "@/components/ErrorBox";
import { FieldError } from "@/components/FieldError";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { applyFieldErrors, errorMessage } from "@/lib/errors";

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

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Logsheets</h1>
        <Button onClick={() => setOpen(true)}>
          <Plus /> New logsheet
        </Button>
      </div>
      <div className="flex items-center gap-3">
        <div className="relative w-72">
          <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
          <Input className="pl-8" placeholder="Search code, name, doc no." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <NativeSelect className="w-56" value={plantId ?? ""} onChange={(e) => setPlantId(e.target.value ? Number(e.target.value) : null)}>
          <option value="">All plants</option>
          {plants.data?.map((p) => (
            <option key={p.id} value={p.id}>{p.code} – {p.name}</option>
          ))}
        </NativeSelect>
        <label className="flex cursor-pointer items-center gap-2 text-sm">
          <Checkbox checked={showInactive} onCheckedChange={(c) => setShowInactive(c === true)} />
          Show inactive
        </label>
      </div>

      {list.isError ? (
        <ErrorBox error={list.error} onRetry={() => list.refetch()} />
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Code</TableHead>
              <TableHead>Name</TableHead>
              <TableHead>Plant</TableHead>
              <TableHead>Doc no.</TableHead>
              <TableHead>Live rev</TableHead>
              <TableHead>Draft</TableHead>
              <TableHead>Machines</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-44 text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {list.isPending && (
              <TableRow><TableCell colSpan={9} className="py-8 text-center text-muted-foreground">Loading…</TableCell></TableRow>
            )}
            {list.data?.length === 0 && (
              <TableRow><TableCell colSpan={9} className="py-8 text-center text-muted-foreground">No logsheets yet. Click "New logsheet".</TableCell></TableRow>
            )}
            {list.data?.map((l) => (
              <TableRow key={l.id} className={l.active ? "" : "opacity-60"}>
                <TableCell className="font-medium">
                  <Link to={`/admin/logsheets/${l.id}`} className="text-primary underline-offset-4 hover:underline">{l.code}</Link>
                </TableCell>
                <TableCell>{l.name}</TableCell>
                <TableCell>{l.plant_code}</TableCell>
                <TableCell>{l.doc_no || "—"}</TableCell>
                <TableCell>{l.live_rev ? <Badge variant="success">Rev {l.live_rev}</Badge> : <span className="text-muted-foreground">None</span>}</TableCell>
                <TableCell>{l.draft_rev ? <Badge variant="outline">Rev {l.draft_rev}</Badge> : "—"}</TableCell>
                <TableCell>{l.machine_count}</TableCell>
                <TableCell><Badge variant={l.active ? "success" : "muted"}>{l.active ? "Active" : "Inactive"}</Badge></TableCell>
                <TableCell>
                  <div className="flex justify-end gap-1">
                    {l.draft_version_id ? (
                      <Button size="sm" variant="outline" asChild title={`Design Rev ${l.draft_rev} (draft): add forms and fields`}>
                        <Link to={`/admin/versions/${l.draft_version_id}`}><PencilRuler /> Design</Link>
                      </Button>
                    ) : l.live_version_id ? (
                      <Button size="sm" variant="outline" asChild title={`View Rev ${l.live_rev} (live). To change it, start a new revision.`}>
                        <Link to={`/admin/versions/${l.live_version_id}`}><Eye /> View</Link>
                      </Button>
                    ) : null}
                    <Button size="icon" variant="ghost" title="Edit details" onClick={() => setEditing(l)}>
                      <Pencil />
                    </Button>
                    {l.active ? (
                      <Button size="icon" variant="ghost" title="Deactivate" className="text-destructive hover:text-destructive" onClick={() => setToggling(l)}>
                        <Ban />
                      </Button>
                    ) : (
                      <Button size="icon" variant="ghost" title="Activate again" onClick={() => setToggling(l)}>
                        <RotateCcw />
                      </Button>
                    )}
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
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
          <NativeSelect id="plant_id" aria-invalid={!!errors.plant_id} {...register("plant_id")}>
            <option value="">— Choose —</option>
            {plants.data?.map((p) => (
              <option key={p.id} value={p.id}>{p.code} – {p.name}</option>
            ))}
          </NativeSelect>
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
          <NativeSelect id="frequency" {...register("frequency")}>
            <option value="shift">Per shift</option>
            <option value="day">Per day</option>
          </NativeSelect>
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
          <NativeSelect id="e-freq" {...register("frequency")}>
            <option value="shift">Per shift</option>
            <option value="day">Per day</option>
          </NativeSelect>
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

import { Loader2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useDesigner, type FormDef } from "@/api/hooks/defs";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { LAYOUT_LABELS } from "@/lib/defs";
import { ApiError, errorMessage } from "@/lib/errors";

export function AddFormDialog({ versionId, open, onOpenChange, onCreated }: { versionId: number; open: boolean; onOpenChange: (o: boolean) => void; onCreated: (f: FormDef) => void }) {
  const d = useDesigner(versionId);
  const [name, setName] = useState("");
  const [layout, setLayout] = useState<FormDef["layout"]>("header");
  const [error, setError] = useState<string | null>(null);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    d.createForm.mutate(
      { name, layout, matrix_rows: [], min_rows: layout === "table" || layout === "header_table" ? 1 : 0 },
      {
        onSuccess: (f) => {
          toast.success(`Form ${f.code} added.`);
          setName("");
          onOpenChange(false);
          onCreated(f);
        },
        onError: (err) => setError(err instanceof ApiError && err.fieldErrors[0] ? err.fieldErrors[0].message : errorMessage(err)),
      },
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <form onSubmit={submit} className="space-y-4">
          <DialogHeader>
            <DialogTitle>Add form</DialogTitle>
            <DialogDescription>A form is one section of the paper logsheet. Its code (F01, F02 …) is set for you.</DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="af-name">Name</Label>
            <Input id="af-name" autoFocus placeholder="Type a name, e.g. Common" value={name} onChange={(e) => setName(e.target.value)} />
            <p className="text-xs text-muted-foreground">Examples: Common, Production Details, Breakdown / Idle Time, Footer.</p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="af-layout">Layout</Label>
            <p className="text-xs text-muted-foreground">Header = single fields. Table = one row per coil/drum. Matrix = fixed rows such as downtime reasons.</p>
            <NativeSelect id="af-layout" value={layout} onChange={(e) => setLayout(e.target.value as FormDef["layout"])}>
              {Object.entries(LAYOUT_LABELS).map(([k, label]) => (
                <option key={k} value={k}>{label}</option>
              ))}
            </NativeSelect>
          </div>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={!name.trim() || d.createForm.isPending}>
              {d.createForm.isPending && <Loader2 className="animate-spin" />} Add form
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

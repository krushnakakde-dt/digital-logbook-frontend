import { Loader2, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useDesigner, type FormDef } from "@/api/hooks/defs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { LAYOUT_LABELS } from "@/lib/defs";
import { ApiError, errorMessage } from "@/lib/errors";
import { MatrixRowsEditor } from "./MatrixRowsEditor";

/** Name, code, layout, matrix rows and starting rows of one form. */
export function FormSettings({ form, versionId, readOnly, plantId, onDeleted }: { form: FormDef; versionId: number; readOnly: boolean; plantId: number; onDeleted: () => void }) {
  const d = useDesigner(versionId);
  const [v, setV] = useState({ code: form.code, name: form.name, layout: form.layout, min_rows: form.min_rows, matrix_rows: form.matrix_rows });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const dirty = JSON.stringify(v) !== JSON.stringify({ code: form.code, name: form.name, layout: form.layout, min_rows: form.min_rows, matrix_rows: form.matrix_rows });
  const isMatrix = v.layout === "matrix" || v.layout === "matrix_header";
  const isTable = v.layout === "table" || v.layout === "header_table";

  const save = () => {
    setErrors({});
    d.updateForm.mutate(
      { id: form.id, body: v },
      {
        onSuccess: () => toast.success("Form saved."),
        onError: (e) => {
          if (e instanceof ApiError && e.fieldErrors.length) setErrors(Object.fromEntries(e.fieldErrors.map((f) => [f.field, f.message])));
          else toast.error(errorMessage(e));
        },
      },
    );
  };

  return (
    <div className="space-y-4 rounded-lg border p-4">
      <div className="grid grid-cols-6 gap-3">
        <div className="col-span-1 space-y-1.5">
          <Label htmlFor="f-code">Code</Label>
          <Input id="f-code" value={v.code} disabled={readOnly} className="font-mono" onChange={(e) => setV({ ...v, code: e.target.value.toUpperCase() })} />
          {errors.code && <p className="text-xs text-destructive">{errors.code}</p>}
        </div>
        <div className="col-span-3 space-y-1.5">
          <Label htmlFor="f-name">Form name</Label>
          <Input id="f-name" value={v.name} disabled={readOnly} onChange={(e) => setV({ ...v, name: e.target.value })} />
          {errors.name && <p className="text-xs text-destructive">{errors.name}</p>}
        </div>
        <div className="col-span-2 space-y-1.5">
          <Label htmlFor="f-layout">Layout</Label>
          <NativeSelect id="f-layout" value={v.layout} disabled={readOnly} onChange={(e) => setV({ ...v, layout: e.target.value as FormDef["layout"] })}>
            {Object.entries(LAYOUT_LABELS).map(([k, label]) => (
              <option key={k} value={k}>{label}</option>
            ))}
          </NativeSelect>
        </div>
        {isTable && (
          <div className="col-span-2 space-y-1.5">
            <Label htmlFor="f-min">Rows shown at start</Label>
            <Input id="f-min" type="number" min={0} max={50} value={v.min_rows} disabled={readOnly} onChange={(e) => setV({ ...v, min_rows: Number(e.target.value) || 0 })} />
            {errors.min_rows && <p className="text-xs text-destructive">{errors.min_rows}</p>}
          </div>
        )}
      </div>
      {isMatrix && (
        <div className="space-y-1.5">
          <Label>Fixed rows</Label>
          <MatrixRowsEditor rows={v.matrix_rows} disabled={readOnly} plantId={plantId} onChange={(rows) => setV({ ...v, matrix_rows: rows })} />
          {errors.matrix_rows && <p className="text-xs text-destructive">{errors.matrix_rows}</p>}
        </div>
      )}
      {!readOnly && (
        <div className="flex items-center justify-between">
          <Button
            type="button"
            variant="ghost"
            className="text-destructive hover:text-destructive"
            onClick={() => {
              if (!confirm(`Remove form ${form.code} – ${form.name} and its ${form.fields.length} fields from this draft?`)) return;
              d.deleteForm.mutate(form.id, {
                onSuccess: () => {
                  toast.success("Form removed.");
                  onDeleted();
                },
                onError: (e) => toast.error(errorMessage(e)),
              });
            }}
          >
            <Trash2 /> Remove form
          </Button>
          <Button type="button" disabled={!dirty || d.updateForm.isPending} onClick={save}>
            {d.updateForm.isPending && <Loader2 className="animate-spin" />} Save form
          </Button>
        </div>
      )}
    </div>
  );
}

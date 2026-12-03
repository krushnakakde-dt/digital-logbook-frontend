import { Loader2, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useDesigner, type FormDef } from "@/api/hooks/defs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dropdown } from "@/components/ui/dropdown";
import { LAYOUT_LABELS } from "@/lib/defs";
import { ApiError, errorMessage } from "@/lib/errors";

/** Code, name, layout and starting rows of one form. The fixed rows are in FixedRowsCard. */
export function FormSettings({ form, versionId, readOnly, onDeleted }: { form: FormDef; versionId: number; readOnly: boolean; onDeleted: () => void }) {
  const d = useDesigner(versionId);
  const saved = { code: form.code, name: form.name, layout: form.layout, min_rows: form.min_rows };
  const [v, setV] = useState(saved);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const dirty = JSON.stringify(v) !== JSON.stringify(saved);
  const isTable = v.layout === "table" || v.layout === "header_table";

  const save = () => {
    setErrors({});
    d.updateForm.mutate(
      { id: form.id, body: { ...v, matrix_rows: form.matrix_rows } },
      {
        onSuccess: () => toast.success("Form saved."),
        onError: (e) => {
          if (e instanceof ApiError && e.fieldErrors.length) setErrors(Object.fromEntries(e.fieldErrors.map((f) => [f.field, f.message])));
          else toast.error(errorMessage(e));
        },
      },
    );
  };

  if (readOnly) {
    return (
      <div className="flex flex-wrap items-center gap-x-8 gap-y-2 rounded-lg border bg-card px-4 py-3">
        <div>
          <div className="text-xs text-muted-foreground">Form</div>
          <div className="font-semibold"><span className="mr-1.5 font-mono text-sm text-muted-foreground">{form.code}</span>{form.name}</div>
        </div>
        <div>
          <div className="text-xs text-muted-foreground">Layout</div>
          <div className="text-sm">{LAYOUT_LABELS[form.layout] ?? form.layout}</div>
        </div>
        {isTable && (
          <div>
            <div className="text-xs text-muted-foreground">Rows at start</div>
            <div className="text-sm tabular-nums">{form.min_rows}</div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-start gap-3 rounded-lg border bg-card p-4">
      <div className="w-28 space-y-1.5">
        <Label htmlFor="f-code">Code</Label>
        <Input id="f-code" value={v.code} className="font-mono" onChange={(e) => setV({ ...v, code: e.target.value.toUpperCase() })} />
        {errors.code && <p className="text-xs text-destructive">{errors.code}</p>}
      </div>
      <div className="min-w-48 flex-1 space-y-1.5">
        <Label htmlFor="f-name">Form name</Label>
        <Input id="f-name" value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} />
        {errors.name && <p className="text-xs text-destructive">{errors.name}</p>}
      </div>
      <div className="w-64 space-y-1.5">
        <Label htmlFor="f-layout">Layout</Label>
        <Dropdown id="f-layout" value={v.layout} onChange={(e) => setV({ ...v, layout: e.target.value as FormDef["layout"] })}>
          {Object.entries(LAYOUT_LABELS).map(([k, label]) => (
            <option key={k} value={k}>{label}</option>
          ))}
        </Dropdown>
        {(errors.layout || errors.matrix_rows) && <p className="text-xs text-destructive">{errors.layout || errors.matrix_rows}</p>}
      </div>
      {isTable && (
        <div className="w-28 space-y-1.5">
          <Label htmlFor="f-min" className="whitespace-nowrap">Rows at start</Label>
          <Input id="f-min" type="number" min={0} max={50} value={v.min_rows} onChange={(e) => setV({ ...v, min_rows: Number(e.target.value) || 0 })} />
          {errors.min_rows && <p className="text-xs text-destructive">{errors.min_rows}</p>}
        </div>
      )}
      <div className="flex items-center gap-1 pt-[1.375rem]">
        <Button
          type="button"
          size="icon"
          variant="ghost"
          title="Remove form"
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
          <Trash2 />
        </Button>
        <Button type="button" disabled={!dirty || d.updateForm.isPending} onClick={save}>
          {d.updateForm.isPending && <Loader2 className="animate-spin" />} Save form
        </Button>
      </div>
    </div>
  );
}

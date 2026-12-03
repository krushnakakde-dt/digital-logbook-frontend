import { Loader2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useDesigner, type FormDef } from "@/api/hooks/defs";
import { Button } from "@/components/ui/button";
import { ApiError, errorMessage } from "@/lib/errors";
import { MatrixRowsEditor } from "./MatrixRowsEditor";

/** The fixed rows of a matrix form, with their own Save button. */
export function FixedRowsCard({ form, versionId, readOnly, plantId }: { form: FormDef; versionId: number; readOnly: boolean; plantId: number }) {
  const d = useDesigner(versionId);
  const [rows, setRows] = useState(form.matrix_rows);
  const [error, setError] = useState("");
  const dirty = JSON.stringify(rows) !== JSON.stringify(form.matrix_rows);

  const save = () => {
    setError("");
    d.updateForm.mutate(
      { id: form.id, body: { code: form.code, name: form.name, layout: form.layout, min_rows: form.min_rows, matrix_rows: rows } },
      {
        onSuccess: () => toast.success("Fixed rows saved."),
        onError: (e) => {
          const fe = e instanceof ApiError ? e.fieldErrors.find((f) => f.field.startsWith("matrix_rows")) : undefined;
          if (fe) setError(fe.message);
          else toast.error(errorMessage(e));
        },
      },
    );
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold">Fixed rows <span className="font-normal text-muted-foreground">({form.matrix_rows.length})</span></h3>
        {!readOnly && (
          <Button size="sm" disabled={!dirty || d.updateForm.isPending} onClick={save}>
            {d.updateForm.isPending && <Loader2 className="animate-spin" />} Save rows
          </Button>
        )}
      </div>
      {readOnly ? (
        <div className="flex flex-wrap gap-1 rounded-lg border bg-card p-3">
          {form.matrix_rows.length === 0 && <span className="text-sm text-muted-foreground">No fixed rows.</span>}
          {form.matrix_rows.map((r) => (
            <span key={r.key} className="rounded-md bg-muted px-2 py-0.5 text-xs">{r.label}</span>
          ))}
        </div>
      ) : (
        <MatrixRowsEditor rows={rows} disabled={false} plantId={plantId} onChange={setRows} />
      )}
      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  );
}

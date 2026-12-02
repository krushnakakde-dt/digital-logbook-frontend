import { ArrowDown, ArrowUp, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useDesigner, type FieldDef, type FormDef } from "@/api/hooks/defs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { TYPE_LABELS } from "@/lib/defs";
import { errorMessage } from "@/lib/errors";
import { FieldDialog } from "./FieldDialog";

const PART_LABEL: Record<string, string> = { header: "Header", table: "Table col", matrix: "Matrix col" };

/** The fields of one form: add, edit, remove, move up and down. */
export function FieldsTable({ form, versionId, readOnly, issues }: { form: FormDef; versionId: number; readOnly: boolean; issues: Map<string, string> }) {
  const d = useDesigner(versionId);
  const [editing, setEditing] = useState<FieldDef | null>(null);
  const [open, setOpen] = useState(false);

  const move = (i: number, dir: number) => {
    const ids = form.fields.map((f) => f.id);
    const [x] = ids.splice(i, 1);
    ids.splice(i + dir, 0, x!);
    d.reorderFields.mutate({ formId: form.id, field_ids: ids }, { onError: (e) => toast.error(errorMessage(e)) });
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold">Fields ({form.fields.length})</h3>
        {!readOnly && (
          <Button size="sm" onClick={() => { setEditing(null); setOpen(true); }}>
            <Plus /> Add field
          </Button>
        )}
      </div>
      <div className="overflow-hidden rounded-lg border">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-left text-muted-foreground">
            <tr>
              <th className="px-3 py-2 font-medium">Label</th>
              <th className="px-3 py-2 font-medium">Key</th>
              <th className="px-3 py-2 font-medium">Type</th>
              <th className="px-3 py-2 font-medium">Part</th>
              <th className="px-3 py-2 font-medium">Rules</th>
              <th className="w-40" />
            </tr>
          </thead>
          <tbody>
            {form.fields.length === 0 && (
              <tr><td colSpan={6} className="px-3 py-6 text-center text-muted-foreground">No fields yet. Click "Add field".</td></tr>
            )}
            {form.fields.map((f, i) => {
              const problem = issues.get(`${form.code}.${f.key}`);
              return (
                <tr key={f.id} className="border-t align-top">
                  <td className="px-3 py-2">
                    <div className="font-medium">{f.label}{f.unit && <span className="ml-1 font-normal text-muted-foreground">({f.unit})</span>}</div>
                    {f.section && <div className="text-xs text-muted-foreground">{f.section}</div>}
                    {problem && <div className="text-xs text-destructive">{problem}</div>}
                  </td>
                  <td className="px-3 py-2 font-mono text-xs">{f.key}</td>
                  <td className="px-3 py-2">{TYPE_LABELS[f.type]}</td>
                  <td className="px-3 py-2">{PART_LABEL[f.part]}</td>
                  <td className="px-3 py-2">
                    <div className="flex flex-wrap gap-1">
                      {f.required && <Badge variant="outline">required</Badge>}
                      {(f.min != null || f.max != null) && <Badge variant="outline">{f.min ?? "…"} – {f.max ?? "…"}</Badge>}
                      {f.auto_fill && <Badge variant="secondary">app: {f.auto_fill}</Badge>}
                      {f.formula && <Badge variant="secondary" className="font-mono">{f.formula}</Badge>}
                      {f.master_ref && <Badge variant="secondary">{f.master_ref}</Badge>}
                      {f.options.length > 0 && <Badge variant="secondary">{f.options.length} options</Badge>}
                      {f.show_total && <Badge variant="secondary">total</Badge>}
                    </div>
                  </td>
                  <td className="px-2 py-1">
                    <div className="flex justify-end">
                      {!readOnly && (
                        <>
                          <Button size="icon" variant="ghost" title="Move up" disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp /></Button>
                          <Button size="icon" variant="ghost" title="Move down" disabled={i === form.fields.length - 1} onClick={() => move(i, 1)}><ArrowDown /></Button>
                        </>
                      )}
                      <Button size="icon" variant="ghost" title={readOnly ? "View" : "Edit"} onClick={() => { setEditing(f); setOpen(true); }} disabled={readOnly}><Pencil /></Button>
                      {!readOnly && (
                        <Button
                          size="icon"
                          variant="ghost"
                          title="Remove"
                          onClick={() => {
                            if (!confirm(`Remove field "${f.label}"?`)) return;
                            d.deleteField.mutate(f.id, { onError: (e) => toast.error(errorMessage(e)) });
                          }}
                        >
                          <Trash2 />
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <FieldDialog form={form} field={editing} versionId={versionId} open={open} onOpenChange={setOpen} />
    </div>
  );
}

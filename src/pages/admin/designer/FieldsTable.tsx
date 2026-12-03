import {
  ArrowDown, ArrowUp, Calculator, Calendar, CircleCheck, Clock, Database, Hash, ListChecks, ListOrdered,
  Pencil, PenLine, Plus, Tag, Timer, ToggleLeft, Trash2, Type, type LucideIcon,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useDesigner, type FieldDef, type FormDef } from "@/api/hooks/defs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AUTO_FILL_LABELS, REPORT_TAGS, TYPE_LABELS } from "@/lib/defs";
import { cn } from "@/lib/utils";
import { errorMessage } from "@/lib/errors";
import { FieldDialog } from "./FieldDialog";

const PART_LABEL: Record<string, string> = { header: "Header", table: "Table column", matrix: "Matrix column" };

const TYPE_ICON: Record<string, LucideIcon> = {
  number: Hash, calc: Calculator, text: Type, alnum: Type, date: Calendar, time: Clock, duration: Timer,
  dropdown: ListChecks, lookup: Database, ok_notok: CircleCheck, yes_no: ToggleLeft, auto_number: ListOrdered, signature: PenLine,
};

const TAG_LABEL: Record<string, string> = Object.fromEntries(REPORT_TAGS.map((t) => [t.value, t.label.split(" (")[0]!]));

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

  // The Part column only helps when a form mixes parts.
  const showPart = new Set(form.fields.map((f) => f.part)).size > 1;
  const cols = 5 + (showPart ? 1 : 0) + (readOnly ? 0 : 1);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold">Fields <span className="font-normal text-muted-foreground">({form.fields.length})</span></h3>
        {!readOnly && (
          <Button size="sm" onClick={() => { setEditing(null); setOpen(true); }}>
            <Plus /> Add field
          </Button>
        )}
      </div>
      <div className="overflow-hidden rounded-lg border bg-card">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
            <tr>
              <th className="w-10 px-3 py-2.5 text-right font-medium">#</th>
              <th className="px-3 py-2.5 font-medium">Label</th>
              <th className="px-3 py-2.5 font-medium">Key</th>
              <th className="px-3 py-2.5 font-medium">Type</th>
              {showPart && <th className="px-3 py-2.5 font-medium">Part</th>}
              <th className="px-3 py-2.5 font-medium">Rules</th>
              {!readOnly && <th className="w-40" />}
            </tr>
          </thead>
          <tbody>
            {form.fields.length === 0 && (
              <tr><td colSpan={cols} className="px-3 py-8 text-center text-muted-foreground">{readOnly ? "This form has no fields." : 'No fields yet. Click "Add field".'}</td></tr>
            )}
            {form.fields.map((f, i) => {
              const problem = issues.get(`${form.code}.${f.key}`);
              const Icon = TYPE_ICON[f.type] ?? Type;
              return (
                <tr key={f.id} className={cn("group border-t transition-colors hover:bg-muted/30", problem && "bg-destructive/5")}>
                  <td className="px-3 py-2.5 text-right align-top text-xs tabular-nums text-muted-foreground">{i + 1}</td>
                  <td className="px-3 py-2.5 align-top">
                    <div className="font-medium">
                      {f.label}
                      {f.required && <span className="ml-0.5 text-destructive" title="Required">*</span>}
                      {f.unit && <span className="ml-1 font-normal text-muted-foreground">({f.unit})</span>}
                    </div>
                    {f.section && <div className="text-xs text-muted-foreground">{f.section}</div>}
                    {problem && <div className="text-xs text-destructive">{problem}</div>}
                  </td>
                  <td className="px-3 py-2.5 align-top"><code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs">{f.key}</code></td>
                  <td className="px-3 py-2.5 align-top">
                    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                      <Icon className="size-4 text-muted-foreground" />
                      {TYPE_LABELS[f.type]}
                    </span>
                  </td>
                  {showPart && <td className="px-3 py-2.5 align-top text-muted-foreground">{PART_LABEL[f.part]}</td>}
                  <td className="px-3 py-2.5 align-top">
                    <div className="flex flex-wrap gap-1">
                      {f.auto_fill && <Badge variant="secondary">Auto: {AUTO_FILL_LABELS[f.auto_fill] ?? f.auto_fill}</Badge>}
                      {f.master_ref && <Badge variant="outline">List: {f.master_ref}</Badge>}
                      {(f.min != null || f.max != null) && <Badge variant="outline">{f.min ?? "…"} – {f.max ?? "…"}</Badge>}
                      {f.formula && <Badge variant="secondary" className="font-mono">= {f.formula}</Badge>}
                      {f.options.length > 0 && <Badge variant="outline">{f.options.length} options</Badge>}
                      {f.show_total && <Badge variant="outline">Σ total</Badge>}
                      {f.report_tag && (
                        <Badge variant="success" className="gap-1"><Tag className="size-3" />{TAG_LABEL[f.report_tag] ?? f.report_tag}</Badge>
                      )}
                    </div>
                  </td>
                  {!readOnly && (
                    <td className="px-2 py-1.5 align-top">
                      <div className="flex justify-end opacity-60 transition-opacity group-hover:opacity-100">
                        <Button size="icon" variant="ghost" title="Move up" disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp /></Button>
                        <Button size="icon" variant="ghost" title="Move down" disabled={i === form.fields.length - 1} onClick={() => move(i, 1)}><ArrowDown /></Button>
                        <Button size="icon" variant="ghost" title="Edit" onClick={() => { setEditing(f); setOpen(true); }}><Pencil /></Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          title="Remove"
                          className="hover:text-destructive"
                          onClick={() => {
                            if (!confirm(`Remove field "${f.label}"?`)) return;
                            d.deleteField.mutate(f.id, { onError: (e) => toast.error(errorMessage(e)) });
                          }}
                        >
                          <Trash2 />
                        </Button>
                      </div>
                    </td>
                  )}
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

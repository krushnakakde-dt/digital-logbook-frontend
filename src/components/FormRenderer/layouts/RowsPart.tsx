import { Plus, Trash2 } from "lucide-react";
import { isComputed, isMatrix, partFields, rowPart, tableRowsOf, type Field } from "@/lib/engine";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { FieldInput } from "../fields/FieldInput";
import { fmtNumber, getIn, pathKey, rowPath } from "../paths";
import type { PartProps } from "../types";

/** Table rows (repeating) or matrix rows (fixed), with a total row when a column asks for one. */
export function RowsPart(props: PartProps) {
  const { form, raw, computed, issues, lookups, readOnly, size, setValue, addRow, removeRow } = props;
  const fields = partFields(form, rowPart(form));
  if (fields.length === 0) return null;
  const matrix = isMatrix(form);
  const rawForm = raw[form.code] ?? {};
  const rows: { key: string | number; label?: string }[] = matrix
    ? (form.matrix_rows ?? []).map((r) => ({ key: r.key, label: r.label }))
    : tableRowsOf(rawForm).map((_, i) => ({ key: i }));
  const totals = (computed[form.code]?.totals ?? {}) as Record<string, unknown>;
  const hasTotals = fields.some((f) => f.show_total);

  // Section headers above columns (e.g. "Baskets Condition" over 4 columns).
  const sections: { label: string; span: number }[] = [];
  for (const f of fields) {
    const s = f.section ?? "";
    const last = sections[sections.length - 1];
    if (last && last.label === s) last.span++;
    else sections.push({ label: s, span: 1 });
  }
  const showSections = sections.some((s) => s.label);

  const cell = (f: Field, r: string | number) => {
    const p = rowPath(form, r, f.key);
    const k = pathKey(p);
    const err = issues.get(k);
    return (
      <td key={f.key} className="px-1.5 py-1 align-top">
        <FieldInput
          field={f}
          value={getIn(isComputed(f) ? computed : raw, p)}
          onChange={(v) => setValue(p, v)}
          error={err}
          readOnly={readOnly}
          lookups={lookups}
          size={size}
          path={k}
          compact
        />
        {err && <p className="mt-0.5 max-w-40 text-xs text-destructive">{err}</p>}
      </td>
    );
  };

  return (
    <div className="space-y-2">
      <div className="overflow-x-auto rounded-lg border">
        <table className={cn("w-full border-collapse", size === "lg" ? "text-base" : "text-sm")}>
          <thead className="bg-muted/60">
            {showSections && (
              <tr>
                {matrix ? <th /> : <th />}
                {sections.map((s, i) => (
                  <th key={i} colSpan={s.span} className="border-b px-2 pt-2 text-center text-xs font-semibold text-muted-foreground">
                    {s.label}
                  </th>
                ))}
                {!matrix && !readOnly && <th />}
              </tr>
            )}
            <tr>
              <th className="w-10 px-2 py-2 text-left font-medium text-muted-foreground">{matrix ? "" : "#"}</th>
              {fields.map((f) => (
                <th key={f.key} className="px-2 py-2 text-left font-medium whitespace-nowrap">
                  {f.label}
                  {f.required && <span className="text-destructive"> *</span>}
                  {f.unit && <span className="ml-1 font-normal text-muted-foreground">({f.unit})</span>}
                </th>
              ))}
              {!matrix && !readOnly && <th className="w-10" />}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={fields.length + 2} className="px-3 py-4 text-center text-muted-foreground">
                  No rows yet.
                </td>
              </tr>
            )}
            {rows.map((r) => (
              <tr key={r.key} className="border-t">
                <td className="px-2 py-1 align-middle font-medium whitespace-nowrap text-muted-foreground">
                  {matrix ? <span className="text-foreground">{r.label}</span> : Number(r.key) + 1}
                </td>
                {fields.map((f) => cell(f, r.key))}
                {!matrix && !readOnly && (
                  <td className="px-1 align-middle">
                    <Button type="button" size="icon" variant="ghost" title="Remove row" onClick={() => removeRow?.(Number(r.key))}>
                      <Trash2 />
                    </Button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
          {hasTotals && (
            <tfoot className="border-t-2 bg-muted/40 font-semibold">
              <tr>
                <td className="px-2 py-2">Total</td>
                {fields.map((f) => (
                  <td key={f.key} className="px-3 py-2">
                    {f.show_total ? fmtNumber(totals[f.key]) || "—" : ""}
                  </td>
                ))}
                {!matrix && !readOnly && <td />}
              </tr>
            </tfoot>
          )}
        </table>
      </div>
      {!matrix && !readOnly && (
        <Button type="button" variant="outline" size={size === "lg" ? "lg" : "sm"} onClick={addRow}>
          <Plus /> Add row
        </Button>
      )}
    </div>
  );
}

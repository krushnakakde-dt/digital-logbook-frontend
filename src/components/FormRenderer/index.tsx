import { useMemo, type KeyboardEvent } from "react";
import { compute, hasHeader, isTable, tableRowsOf, type Context, type Data, type Form, type Issue } from "@/lib/engine";
import { HeaderPart } from "./layouts/HeaderPart";
import { RowsPart } from "./layouts/RowsPart";
import { setIn } from "./paths";
import { issueMap, type Lookups } from "./types";

export type { Lookups, Option } from "./types";

type Props = {
  form: Form;
  /** Values as typed. The renderer never replaces them with server data. */
  data: Data;
  onChange: (next: Data) => void;
  context: Context;
  issues: Issue[];
  lookups: Lookups;
  readOnly?: boolean;
  size?: "md" | "lg";
  /** The page already shows the values the app fills (machine, date, shift, operator): do not repeat them. */
  hideAuto?: boolean;
};

/**
 * Draws one form for both the admin Preview and the operator Fill page.
 * Formulas and totals are computed here for display; the backend computes them again on save.
 * Enter moves to the next field.
 */
export function FormRenderer({ form, data, onChange, context, issues, lookups, readOnly = false, size = "md", hideAuto = false }: Props) {
  const schema = useMemo(() => ({ forms: [form] }), [form]);
  // Read-only shows exactly what was stored (the server already computed it).
  // Recomputing would replace stored app values, e.g. the operator name with the viewer's name.
  const computed = useMemo(() => (readOnly ? data : compute(schema, data, context)), [readOnly, schema, data, context]);
  const map = useMemo(() => issueMap(issues), [issues]);

  const setValue = (p: (string | number)[], v: unknown) => onChange(setIn(data, p, v));
  const addRow = () => {
    const rows = tableRowsOf(data[form.code] ?? {});
    onChange(setIn(data, [form.code, "rows"], [...rows, {}]));
  };
  const removeRow = (i: number) => {
    const rows = tableRowsOf(data[form.code] ?? {}).filter((_, j) => j !== i);
    onChange(setIn(data, [form.code, "rows"], rows));
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const t = e.target as HTMLElement;
    if (e.key !== "Enter" || !(t instanceof HTMLInputElement || t instanceof HTMLSelectElement)) return;
    e.preventDefault();
    const all = Array.from(e.currentTarget.querySelectorAll<HTMLElement>("[data-field-input]:not([disabled])"));
    const next = all[all.indexOf(t) + 1];
    next?.focus();
  };

  const props = { form, raw: data, computed, issues: map, lookups, readOnly, size, setValue, addRow, removeRow, hideAuto };
  return (
    <div onKeyDown={onKeyDown} className="space-y-6">
      {hasHeader(form) && <HeaderPart {...props} />}
      {(isTable(form) || form.layout === "matrix" || form.layout === "matrix_header") && <RowsPart {...props} />}
    </div>
  );
}

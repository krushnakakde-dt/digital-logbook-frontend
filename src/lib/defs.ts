import type { FormDef } from "@/api/hooks/defs";
import type { Form } from "@/lib/engine";

/** API form definitions are engine forms with ids; this drops the extras. */
export function toEngineForm(f: FormDef): Form {
  return {
    code: f.code,
    name: f.name,
    layout: f.layout,
    matrix_rows: f.matrix_rows,
    min_rows: f.min_rows,
    fields: f.fields.map((x) => ({ ...x })),
  };
}

export const LAYOUT_LABELS: Record<string, string> = {
  header: "Header (single fields)",
  table: "Table (repeating rows)",
  header_table: "Header + table",
  matrix: "Matrix (fixed rows × columns)",
  matrix_header: "Header + matrix",
};

export const TYPE_LABELS: Record<string, string> = {
  number: "Number",
  calc: "Number (formula)",
  text: "Text",
  alnum: "Alphanumeric",
  date: "Date",
  time: "Time",
  duration: "Duration (formula)",
  dropdown: "Dropdown",
  lookup: "Lookup (master list)",
  ok_notok: "OK / Not OK",
  yes_no: "Yes / No",
  auto_number: "Auto number",
  signature: "Signature",
};

export const AUTO_FILL_LABELS: Record<string, string> = {
  "": "— None —",
  machine: "Machine",
  shift: "Shift",
  date: "Date",
  operator: "Operator name",
};

/** A field key from a label: "Net Weight (kg)" → "net_weight_kg". */
export function keyFromLabel(label: string): string {
  let k = label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  if (!/^[a-z]/.test(k)) k = "f_" + k;
  return k.slice(0, 40).replace(/_+$/, "");
}

/** Report tags a field can have. The backend copies tagged values into the report tables on submit. */
export const REPORT_TAGS = [
  { value: "production_qty", label: "Production quantity" },
  { value: "production_size", label: "Production size" },
  { value: "production_hours", label: "Production hours" },
  { value: "downtime_hours", label: "Downtime hours (matrix row = reason)" },
  { value: "downtime_reason", label: "Downtime reason (for a table)" },
  { value: "scrap_qty", label: "Scrap quantity" },
  { value: "scrap_type", label: "Scrap type" },
  { value: "reading", label: "Process reading (trend vs min / max)" },
] as const;

/**
 * Engine types. Same shapes and rules as backend/internal/engine (Go).
 * The frontend engine is for quick feedback only. The backend is the final check.
 */

export type Layout = "header" | "table" | "matrix" | "header_table" | "matrix_header";
export type Part = "header" | "table" | "matrix";
export type FieldType =
  | "number" | "calc" | "text" | "alnum" | "date" | "time" | "duration"
  | "dropdown" | "lookup" | "ok_notok" | "yes_no" | "auto_number" | "signature";
export type AutoFill = "" | "machine" | "shift" | "date" | "operator";

export const ALL_TYPES: FieldType[] = [
  "number", "calc", "text", "alnum", "date", "time", "duration",
  "dropdown", "lookup", "ok_notok", "yes_no", "auto_number", "signature",
];

export const PARTS_FOR: Record<Layout, Part[]> = {
  header: ["header"],
  table: ["table"],
  header_table: ["header", "table"],
  matrix: ["matrix"],
  matrix_header: ["header", "matrix"],
};

export type MatrixRow = { key: string; label: string };

export type Field = {
  key: string;
  label: string;
  type: FieldType;
  part: Part;
  section?: string;
  unit?: string;
  required?: boolean;
  min?: number | null;
  max?: number | null;
  options?: string[];
  master_ref?: string;
  default_value?: string;
  formula?: string;
  auto_fill?: AutoFill;
  read_only?: boolean;
  show_total?: boolean;
  report_tag?: string;
};

export type Form = {
  code: string;
  name: string;
  layout: Layout;
  matrix_rows?: MatrixRow[];
  min_rows?: number;
  fields: Field[];
};

export type Schema = { forms: Form[] };

export type Context = {
  date?: string;
  machine?: string;
  shift?: string;
  operator?: string;
  /** Allowed codes per master_ref. A missing master_ref is not checked. */
  lookups?: Record<string, string[]>;
  signature?: Record<string, unknown>;
};

export type Issue = { path: string; form: string; field: string; row?: string; message: string };
export type Mode = "draft" | "submit";

/* eslint-disable @typescript-eslint/no-explicit-any */
export type Obj = Record<string, any>;
export type Data = Record<string, Obj>;

export function isComputed(f: Field): boolean {
  return f.type === "calc" || f.type === "duration" || f.type === "auto_number" || f.type === "signature" || !!f.auto_fill;
}

export const hasHeader = (f: Form) => f.layout === "header" || f.layout === "header_table" || f.layout === "matrix_header";
export const isTable = (f: Form) => f.layout === "table" || f.layout === "header_table";
export const isMatrix = (f: Form) => f.layout === "matrix" || f.layout === "matrix_header";
export const rowPart = (f: Form): Part => (isMatrix(f) ? "matrix" : "table");
export const partFields = (f: Form, part: Part) => f.fields.filter((x) => x.part === part);

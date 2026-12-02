/** Publish checks. Same rules as backend/internal/engine/check.go. Used by the designer for quick feedback. */
import { parseFormula } from "./formula";
import { ALL_TYPES, PARTS_FOR, isMatrix, partFields, rowPart, type Field, type Form, type Issue, type Part, type Schema } from "./types";

const formCodeRe = /^[A-Za-z][A-Za-z0-9_]{0,19}$/;
const fieldKeyRe = /^[a-z][a-z0-9_]{0,39}$/;
const rowKeyRe = /^[A-Za-z0-9_]{1,40}$/;
const RESERVED = ["and", "or", "not", "in", "nil", "true", "false", "let", "if", "else",
  "matches", "contains", "startswith", "endswith", "duration", "round", "min", "max", "abs"];

export const validFieldKey = (k: string) => fieldKeyRe.test(k) && !RESERVED.includes(k.toLowerCase());
export const validFormCode = (c: string) => formCodeRe.test(c);
export const validRowKey = (k: string) => rowKeyRe.test(k);

export function checkSchema(s: Schema, listExists: (code: string) => boolean): Issue[] {
  const out: Issue[] = [];
  const add = (form: string, field: string, message: string) =>
    out.push({ path: field ? `${form}.${field}` : form, form, field, message });
  if (s.forms.length === 0) {
    add("", "", "Add at least one form.");
    return out;
  }
  const codes = new Set<string>();
  for (const f of s.forms) {
    if (!validFormCode(f.code)) add(f.code, "", "Form code must start with a letter and use letters, digits or _.");
    if (codes.has(f.code.toUpperCase())) add(f.code, "", `Two forms have the code ${f.code}.`);
    codes.add(f.code.toUpperCase());
    if (!f.name.trim()) add(f.code, "", "The form needs a name.");
    const parts = PARTS_FOR[f.layout];
    if (!parts) {
      add(f.code, "", `Unknown layout ${f.layout}.`);
      continue;
    }
    if (f.fields.length === 0) {
      add(f.code, "", `The form ${f.name} has no fields.`);
      continue;
    }
    if (isMatrix(f)) {
      const rows = f.matrix_rows ?? [];
      if (rows.length === 0) add(f.code, "", "A matrix form needs at least one row.");
      const seen = new Set<string>();
      for (const r of rows) {
        if (!validRowKey(r.key) || !r.label.trim()) {
          add(f.code, "", "Every matrix row needs a key (letters, digits, _) and a label.");
          break;
        }
        if (seen.has(r.key)) add(f.code, "", `Two matrix rows have the key ${r.key}.`);
        seen.add(r.key);
      }
    }
    if (f.layout !== "header" && partFields(f, rowPart(f)).length === 0) add(f.code, "", `Add at least one ${rowPart(f)} column.`);

    const keys = new Map<string, Field>();
    for (const fl of f.fields) {
      if (keys.has(fl.key)) add(f.code, fl.key, `Two fields have the key ${fl.key}.`);
      keys.set(fl.key, fl);
    }
    for (const fl of f.fields) checkField(f, fl, parts, keys, listExists, add);
  }
  return out;
}

function checkField(
  f: Form, fl: Field, parts: Part[], keys: Map<string, Field>,
  listExists: (code: string) => boolean, add: (form: string, field: string, msg: string) => void,
) {
  if (!validFieldKey(fl.key)) add(f.code, fl.key, "Key must start with a small letter and use small letters, digits or _ (not a reserved word).");
  if (!fl.label.trim()) add(f.code, fl.key, "The field needs a label.");
  if (!ALL_TYPES.includes(fl.type)) {
    add(f.code, fl.key, `Unknown type ${fl.type}.`);
    return;
  }
  if (!parts.includes(fl.part)) add(f.code, fl.key, `The ${f.layout} layout has no ${fl.part} part.`);
  if (fl.min != null && fl.max != null && fl.min > fl.max) add(f.code, fl.key, "Min must not be more than max.");
  if (fl.type === "dropdown" && !(fl.options ?? []).length) add(f.code, fl.key, "A dropdown needs options.");
  if (fl.type === "lookup") {
    const ref = fl.master_ref ?? "";
    const ok = ["machines", "shifts", "employees"].includes(ref) || (ref.startsWith("list:") && listExists(ref.slice(5)));
    if (!ok) add(f.code, fl.key, "The lookup must point to machines, shifts, employees or an existing list.");
  }
  if (fl.type === "calc" || fl.type === "duration") {
    const src = fl.formula ?? "";
    if (!src.trim()) add(f.code, fl.key, "Enter a formula.");
    else {
      try {
        const fm = parseFormula(src);
        for (const ref of fm.refs) {
          const other = keys.get(ref);
          if (!other) {
            add(f.code, fl.key, `The formula uses ${ref}, which is not a field of this form.`);
            continue;
          }
          if (other.part !== fl.part && other.part !== "header")
            add(f.code, fl.key, `The formula can use fields of its own part and header fields only (${ref}).`);
          if (ref === fl.key) add(f.code, fl.key, "The formula cannot use its own field.");
        }
      } catch (e) {
        add(f.code, fl.key, (e as Error).message);
      }
    }
  }
  if (fl.type === "auto_number" && fl.part !== "table") add(f.code, fl.key, "An auto number only works in a table.");
  if (fl.auto_fill) {
    if (!["machine", "shift", "date", "operator"].includes(fl.auto_fill)) add(f.code, fl.key, `Unknown app value ${fl.auto_fill}.`);
    if (fl.part !== "header") add(f.code, fl.key, "App values (machine, shift, date, operator) only work in the header.");
  }
  if (fl.show_total) {
    if (fl.part === "header") add(f.code, fl.key, "A total only works on a table or matrix column.");
    if (!["number", "calc", "duration"].includes(fl.type)) add(f.code, fl.key, "A total only works on number columns.");
  }
}

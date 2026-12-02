/** Validate. Same rules as backend/internal/engine/validate.go. */
import { matrixRowsOf, rowIsEmpty, tableRowsOf } from "./compute";
import {
  hasHeader, isComputed, isMatrix, isTable, partFields, rowPart,
  type Context, type Data, type Field, type Issue, type Mode, type Obj, type Schema,
} from "./types";
import { alnumRe, isEmpty, minutes, toNumber, validDate } from "./values";

const fmtNum = (n: number) => String(n);

/** A message for a bad value, or "". */
export function checkValue(f: Field, v: unknown, ctx: Context, mode: Mode): string {
  if (f.type === "signature" || f.type === "auto_number") return "";
  if (isEmpty(v)) return mode === "submit" && f.required && !isComputed(f) ? "Required." : "";
  switch (f.type) {
    case "number":
    case "calc":
    case "duration": {
      const n = toNumber(v);
      if (n === null) return "Enter a number.";
      if (f.min !== null && f.min !== undefined && n < f.min) return `Must be at least ${fmtNum(f.min)}.`;
      if (f.max !== null && f.max !== undefined && n > f.max) return `Must be at most ${fmtNum(f.max)}.`;
      return "";
    }
    case "text":
      if (typeof v !== "string") return "Enter text.";
      return [...v].length > 500 ? "Use at most 500 characters." : "";
    case "alnum":
      if (typeof v !== "string") return typeof v === "number" ? "" : "Enter letters and digits.";
      if ([...v].length > 100) return "Use at most 100 characters.";
      return alnumRe.test(v) ? "" : "Use only letters, digits, space and . / - _ #.";
    case "date":
      return validDate(v) ? "" : "Enter a date (YYYY-MM-DD).";
    case "time":
      return minutes(v) === null ? "Enter a time (HH:MM)." : "";
    case "dropdown":
      return typeof v === "string" && (f.options ?? []).includes(v) ? "" : "Choose a value from the list.";
    case "lookup": {
      if (typeof v !== "string") return "Choose a value from the list.";
      const allowed = ctx.lookups?.[f.master_ref ?? ""];
      return allowed && !allowed.includes(v) ? "Choose a value from the list." : "";
    }
    case "ok_notok":
      return v === "OK" || v === "NOT_OK" ? "" : "Choose OK or Not OK.";
    case "yes_no":
      return v === "YES" || v === "NO" ? "" : "Choose Yes or No.";
  }
  return "";
}

/** Checks data (after compute). In draft mode empty required fields are fine. */
export function validate(s: Schema, data: Data, ctx: Context, mode: Mode): Issue[] {
  const out: Issue[] = [];
  for (const f of s.forms) {
    const fd: Obj = data[f.code] ?? {};
    if (hasHeader(f)) {
      const h: Obj = f.layout === "header" ? fd : (fd.header ?? {});
      const base = f.layout === "header" ? f.code : `${f.code}.header`;
      for (const fl of partFields(f, "header")) {
        const msg = checkValue(fl, h[fl.key], ctx, mode);
        if (msg) out.push({ path: `${base}.${fl.key}`, form: f.code, field: fl.key, message: msg });
      }
    }
    const rf = partFields(f, rowPart(f));
    if (isTable(f)) {
      tableRowsOf(fd).forEach((r, i) => {
        if (rowIsEmpty(rf, r)) return;
        for (const fl of rf) {
          const msg = checkValue(fl, r[fl.key], ctx, mode);
          if (msg) out.push({ path: `${f.code}.rows.${i}.${fl.key}`, form: f.code, field: fl.key, row: String(i), message: msg });
        }
      });
    } else if (isMatrix(f)) {
      const rows = matrixRowsOf(f, fd);
      for (const mr of f.matrix_rows ?? []) {
        const r = rows[mr.key];
        if (!r || rowIsEmpty(rf, r)) continue;
        for (const fl of rf) {
          const msg = checkValue(fl, r[fl.key], ctx, mode);
          if (msg) out.push({ path: `${f.code}.rows.${mr.key}.${fl.key}`, form: f.code, field: fl.key, row: mr.key, message: msg });
        }
      }
    }
  }
  return out;
}

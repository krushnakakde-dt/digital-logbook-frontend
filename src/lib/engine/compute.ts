/** Compute and Initial. Same rules as backend/internal/engine/compute.go. */
import { evalFormula, parseFormula, type Formula } from "./formula";
import {
  hasHeader, isComputed, isMatrix, isTable, partFields, rowPart,
  type Context, type Data, type Field, type Form, type Obj, type Schema,
} from "./types";
import { isEmpty, round6, toNumber } from "./values";

const asObj = (v: unknown): Obj => (v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : {});

export function headerOf(f: Form, fd: Obj): Obj {
  if (f.layout === "header") return fd;
  const h = asObj(fd.header);
  fd.header = h;
  return h;
}

export function tableRowsOf(fd: Obj): Obj[] {
  return Array.isArray(fd.rows) ? fd.rows.filter((r: unknown) => r && typeof r === "object" && !Array.isArray(r)) : [];
}

export function matrixRowsOf(f: Form, fd: Obj): Record<string, Obj> {
  const src = asObj(fd.rows);
  const out: Record<string, Obj> = {};
  for (const r of f.matrix_rows ?? []) {
    const v = src[r.key];
    if (v && typeof v === "object" && !Array.isArray(v)) out[r.key] = v as Obj;
  }
  return out;
}

export function rowIsEmpty(fields: Field[], row: Obj): boolean {
  return fields.every((f) => isComputed(f) || isEmpty(row[f.key]));
}

function normalize(fields: Field[], m: Obj) {
  for (const f of fields) {
    if (f.type !== "number" || !(f.key in m)) continue;
    const v = m[f.key];
    if (isEmpty(v)) m[f.key] = null;
    else {
      const n = toNumber(v);
      if (n !== null) m[f.key] = n;
    }
  }
}

const formulaCache = new Map<string, Formula | null>();
function cachedFormula(src: string): Formula | null {
  if (!formulaCache.has(src)) {
    try {
      formulaCache.set(src, parseFormula(src));
    } catch {
      formulaCache.set(src, null);
    }
  }
  return formulaCache.get(src)!;
}

function runFormulas(fields: Field[], target: Obj, env: Obj) {
  for (let pass = 0; pass <= fields.length; pass++) {
    let changed = false;
    for (const f of fields) {
      if (f.type !== "calc" && f.type !== "duration") continue;
      const fm = cachedFormula(f.formula ?? "");
      const val = fm ? evalFormula(fm, env) : null;
      if ((target[f.key] ?? null) !== val) changed = true;
      target[f.key] = val;
      env[f.key] = val;
    }
    if (!changed) return;
  }
}

function totals(fields: Field[], rows: Obj[]): Obj {
  const out: Obj = {};
  for (const f of fields) {
    if (!f.show_total) continue;
    let sum = 0;
    let any = false;
    for (const r of rows) {
      const n = toNumber(r[f.key]);
      if (n !== null) {
        sum += n;
        any = true;
      }
    }
    out[f.key] = any ? round6(sum) : null;
  }
  return out;
}

/** Returns a copy of data with every app value filled in (app values, auto numbers, formulas, totals). */
export function compute(s: Schema, data: Data, ctx: Context): Data {
  const out: Data = structuredClone(data ?? {});
  for (const f of s.forms) {
    const fd = asObj(out[f.code]);
    out[f.code] = fd;

    let h: Obj = {};
    const hf = partFields(f, "header");
    if (hasHeader(f)) {
      h = headerOf(f, fd);
      normalize(hf, h);
      for (const fl of hf) {
        if (fl.auto_fill === "machine") h[fl.key] = ctx.machine ?? "";
        else if (fl.auto_fill === "shift") h[fl.key] = ctx.shift ?? "";
        else if (fl.auto_fill === "date") h[fl.key] = ctx.date ?? "";
        else if (fl.auto_fill === "operator") h[fl.key] = ctx.operator ?? "";
        if (fl.type === "signature" && ctx.signature) h[fl.key] = ctx.signature;
      }
      runFormulas(hf, h, { ...h });
    }

    const rf = partFields(f, rowPart(f));
    if (isTable(f)) {
      const rows = tableRowsOf(fd);
      rows.forEach((r, i) => {
        normalize(rf, r);
        for (const fl of rf) if (fl.type === "auto_number") r[fl.key] = i + 1;
        runFormulas(rf, r, { ...h, ...r });
      });
      fd.rows = rows;
      fd.totals = totals(rf, rows);
    } else if (isMatrix(f)) {
      const rows = matrixRowsOf(f, fd);
      const obj: Obj = {};
      const all: Obj[] = [];
      for (const mr of f.matrix_rows ?? []) {
        const r = rows[mr.key];
        if (!r) continue;
        normalize(rf, r);
        runFormulas(rf, r, { ...h, ...r });
        obj[mr.key] = r;
        all.push(r);
      }
      fd.rows = obj;
      fd.totals = totals(rf, all);
    }
  }
  return out;
}

function defaultValue(f: Field): unknown {
  if (f.type === "number") {
    const n = toNumber(f.default_value);
    if (n !== null) return n;
  }
  return f.default_value;
}

/** Data of a new entry: defaults, app values and the starting table rows. */
export function initial(s: Schema, ctx: Context): Data {
  const d: Data = {};
  for (const f of s.forms) {
    const fd: Obj = {};
    if (hasHeader(f)) {
      const h = headerOf(f, fd);
      for (const fl of partFields(f, "header")) if (fl.default_value && !isComputed(fl)) h[fl.key] = defaultValue(fl);
    }
    if (isTable(f)) {
      fd.rows = Array.from({ length: f.min_rows ?? 0 }, () => {
        const r: Obj = {};
        for (const fl of partFields(f, "table")) if (fl.default_value && !isComputed(fl)) r[fl.key] = defaultValue(fl);
        return r;
      });
    } else if (isMatrix(f)) {
      fd.rows = {};
    }
    d[f.code] = fd;
  }
  return compute(s, d, ctx);
}

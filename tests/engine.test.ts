import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { checkSchema, compute, evalFormula, initial, parseFormula, validate, type Context, type Data, type Mode, type Schema } from "@/lib/engine";

/* The same cases run in Go: backend/internal/engine/engine_test.go */
type Cases = {
  formulas: { formula: string; env?: Record<string, unknown>; result?: number | null; error?: boolean }[];
  cases: { name: string; schema: Schema; context: Context; mode: Mode; data: Data; expect: { values: Record<string, unknown>; issues: string[] } }[];
  schema_checks: { name: string; lists: string[]; schema: Schema; issues: string[] }[];
};
const cases: Cases = JSON.parse(readFileSync(resolve(import.meta.dirname, "../../backend/testdata/engine_cases.json"), "utf8"));

function get(d: unknown, path: string): unknown {
  let cur: unknown = d;
  for (const p of path.split(".")) {
    if (Array.isArray(cur)) cur = cur[Number(p)];
    else if (cur && typeof cur === "object") cur = (cur as Record<string, unknown>)[p];
    else return null;
  }
  return cur ?? null;
}

describe("shared formulas", () => {
  for (const c of cases.formulas) {
    it(c.formula, () => {
      if (c.error) {
        expect(() => parseFormula(c.formula)).toThrow();
        return;
      }
      expect(evalFormula(parseFormula(c.formula), c.env ?? {})).toBe(c.result ?? null);
    });
  }
});

describe("shared compute + validate cases", () => {
  for (const c of cases.cases) {
    it(c.name, () => {
      const out = compute(c.schema, c.data, c.context);
      for (const [path, want] of Object.entries(c.expect.values)) expect(get(out, path), path).toEqual(want);
      const got = validate(c.schema, out, c.context, c.mode).map((i) => i.path).sort();
      expect(got).toEqual([...c.expect.issues].sort());
    });
  }
});

describe("shared schema checks", () => {
  for (const c of cases.schema_checks) {
    it(c.name, () => {
      const got = checkSchema(c.schema, (code) => c.lists.includes(code)).map((i) => i.path).sort();
      expect(got).toEqual([...c.issues].sort());
    });
  }
});

describe("compute", () => {
  it("does not change its input", () => {
    const s: Schema = { forms: [{ code: "F01", name: "x", layout: "header", fields: [{ key: "m", label: "M", type: "text", part: "header", auto_fill: "machine" }] }] };
    const input: Data = { F01: { m: "old" } };
    compute(s, input, { machine: "RBD-1" });
    expect(input.F01!.m).toBe("old");
  });

  it("builds initial data with defaults and rows", () => {
    const s: Schema = {
      forms: [
        { code: "F01", name: "x", layout: "header", fields: [
          { key: "d", label: "D", type: "date", part: "header", auto_fill: "date" },
          { key: "n", label: "N", type: "number", part: "header", default_value: "5" },
        ] },
        { code: "F02", name: "y", layout: "table", min_rows: 3, fields: [
          { key: "sr", label: "Sr", type: "auto_number", part: "table" },
          { key: "t", label: "T", type: "text", part: "table", default_value: "ok" },
        ] },
      ],
    };
    const d = initial(s, { date: "2026-12-02" });
    expect(get(d, "F01.d")).toBe("2026-12-02");
    expect(get(d, "F01.n")).toBe(5);
    expect(get(d, "F02.rows.2.sr")).toBe(3);
    expect(get(d, "F02.rows.0.t")).toBe("ok");
  });
});

import type { Data, Form } from "@/lib/engine";

/** The path of a header value: F01.key or F01.header.key. Same as the engine issue paths. */
export function headerPath(form: Form, key: string): (string | number)[] {
  return form.layout === "header" ? [form.code, key] : [form.code, "header", key];
}

export const rowPath = (form: Form, row: string | number, key: string): (string | number)[] => [form.code, "rows", row, key];

export const pathKey = (p: (string | number)[]) => p.join(".");

/* eslint-disable @typescript-eslint/no-explicit-any */
export function getIn(d: unknown, p: (string | number)[]): any {
  let cur: any = d;
  for (const k of p) {
    if (cur === null || cur === undefined) return undefined;
    cur = cur[k];
  }
  return cur;
}

/** Returns a copy of data with one value set. Creates objects and arrays on the way. */
export function setIn(d: Data, p: (string | number)[], value: unknown): Data {
  const out: any = structuredClone(d ?? {});
  let cur = out;
  for (let i = 0; i < p.length - 1; i++) {
    const k = p[i]!;
    const nextIsIndex = typeof p[i + 1] === "number";
    if (cur[k] === null || cur[k] === undefined || typeof cur[k] !== "object") cur[k] = nextIsIndex ? [] : {};
    cur = cur[k];
  }
  cur[p[p.length - 1]!] = value;
  return out;
}

/** Shows a number with at most 3 decimals. */
export function fmtNumber(v: unknown): string {
  if (typeof v !== "number" || !Number.isFinite(v)) return v === null || v === undefined ? "" : String(v);
  return String(Math.round(v * 1000) / 1000);
}

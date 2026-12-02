/** Small value helpers. Same rules as backend/internal/engine/values.go. */

export function isEmpty(v: unknown): boolean {
  return v === null || v === undefined || (typeof v === "string" && v.trim() === "");
}

/** Reads a number from a number or a numeric string. */
export function toNumber(v: unknown): number | null {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (typeof v === "string") {
    const s = v.trim();
    if (s === "" || !/^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(s)) return null;
    const n = Number(s);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

/** Removes float noise like 0.30000000000000004. Same as Go round6 (round half away from zero). */
export function round6(n: number): number {
  const r = Math.sign(n) * Math.round(Math.abs(n) * 1e6) / 1e6;
  return Object.is(r, -0) ? 0 : r;
}

const timeRe = /^([01]\d|2[0-3]):[0-5]\d$/;

export function minutes(v: unknown): number | null {
  if (typeof v !== "string" || !timeRe.test(v)) return null;
  return Number(v.slice(0, 2)) * 60 + Number(v.slice(3));
}

/** to − from in hours. Crossing midnight works (22:00 → 06:00 = 8). */
export function durationHours(from: unknown, to: unknown): number | null {
  const a = minutes(from);
  const b = minutes(to);
  if (a === null || b === null) return null;
  let d = b - a;
  if (d < 0) d += 24 * 60;
  return round6(d / 60);
}

export function validDate(s: unknown): boolean {
  if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split("-").map(Number) as [number, number, number];
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export const alnumRe = /^[A-Za-z0-9 ./\-_#]*$/;

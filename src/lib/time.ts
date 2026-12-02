/**
 * Plant time zone helpers. Dates and times are always shown in the plant zone,
 * never the browser zone. The zone comes from the backend (`time_zone` on /me).
 */

let plantTimeZone = "Asia/Kolkata";

export function setPlantTimeZone(tz: string) {
  if (tz) plantTimeZone = tz;
}

export function getPlantTimeZone() {
  return plantTimeZone;
}

/** The calendar date in the plant zone, as YYYY-MM-DD. */
export function plantDate(at: Date = new Date(), tz = plantTimeZone): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(at);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

/** Shows a moment as "02 Dec 2026, 14:05" in the plant zone. */
export function formatDateTime(value: string | Date, tz = plantTimeZone): string {
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: tz,
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(d);
}

/** Shows a YYYY-MM-DD date as "02 Dec 2026". It does not shift the day. */
export function formatDate(ymd: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd);
  if (!m) return ymd;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "UTC",
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(d);
}

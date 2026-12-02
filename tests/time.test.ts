import { describe, expect, it } from "vitest";
import { formatDate, formatDateTime, plantDate } from "@/lib/time";

describe("plant time", () => {
  // 2026-12-02 20:00 UTC is already 2026-12-03 01:30 in India.
  const lateUtc = new Date("2026-12-02T20:00:00Z");

  it("uses the plant zone for today's date, not UTC", () => {
    expect(plantDate(lateUtc, "Asia/Kolkata")).toBe("2026-12-03");
    expect(plantDate(lateUtc, "UTC")).toBe("2026-12-02");
  });

  it("formats date and time in the plant zone", () => {
    expect(formatDateTime(lateUtc, "Asia/Kolkata")).toBe("03 Dec 2026, 01:30");
    expect(formatDateTime("not a date")).toBe("");
  });

  it("formats a plain date without shifting the day", () => {
    expect(formatDate("2026-12-03")).toBe("03 Dec 2026");
    expect(formatDate("bad")).toBe("bad");
  });
});

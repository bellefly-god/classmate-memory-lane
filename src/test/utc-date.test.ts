import { describe, expect, it, vi } from "vitest";
import { addDaysUtc, addYearsUtc, todayIso } from "@/lib/format";

describe("UTC calendar dates", () => {
  it("todayIso returns a yyyy-mm-dd UTC day", () => {
    expect(todayIso()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("adds years without shifting the calendar day", () => {
    expect(addYearsUtc("2026-11-08", 1)).toBe("2027-11-08");
    expect(addYearsUtc("2026-11-08", 5)).toBe("2031-11-08");
    expect(addYearsUtc("2026-11-08", 10)).toBe("2036-11-08");
    expect(addYearsUtc("2026-12-31", 3)).toBe("2029-12-31");
  });

  it("clamps Feb 29 into Feb 28 in non-leap target years", () => {
    expect(addYearsUtc("2028-02-29", 1)).toBe("2029-02-28");
    expect(addYearsUtc("2028-02-29", 4)).toBe("2032-02-29");
  });

  it("stays on the UTC day even at a UTC+8 local midnight boundary", () => {
    vi.useFakeTimers();
    // 2026-11-08 00:30 in UTC+8 is still 2026-11-07 in UTC.
    vi.setSystemTime(new Date("2026-11-07T16:30:00.000Z"));
    expect(todayIso()).toBe("2026-11-07");
    expect(addYearsUtc(todayIso(), 5)).toBe("2031-11-07");
    expect(addDaysUtc(todayIso(), 1)).toBe("2026-11-08");
    vi.useRealTimers();
  });

  it("adds days across month and year boundaries in UTC", () => {
    expect(addDaysUtc("2026-11-08", 1)).toBe("2026-11-09");
    expect(addDaysUtc("2026-11-30", 1)).toBe("2026-12-01");
    expect(addDaysUtc("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDaysUtc("2028-02-28", 1)).toBe("2028-02-29");
    expect(addDaysUtc("2026-03-01", -1)).toBe("2026-02-28");
  });

  it("caps letter dates at 50 UTC years from today", () => {
    expect(addYearsUtc("2026-11-07", 50)).toBe("2076-11-07");
    expect(addYearsUtc("2028-02-29", 50)).toBe("2078-02-28");
  });
});

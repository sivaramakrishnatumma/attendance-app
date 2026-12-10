import { describe, expect, it } from "vitest";
import { datesInMonth, dayStatus, isMonth, monthLabel, shiftMonth } from "@/lib/attendance/status";

const today = "2026-12-10";
const rec = (inAt: string | null, outAt: string | null, override: "present" | "absent" | null = null) => ({
  checkInAt: inAt,
  checkOutAt: outAt,
  workedMinutes: outAt ? 540 : null,
  statusOverride: override,
});

describe("day status", () => {
  it.each([
    ["checked in and out", "2026-12-09", false, rec("x", "y"), "present"],
    ["checked in today, not out", today, false, rec("x", null), "checked_in"],
    ["past day, never checked out", "2026-12-09", false, rec("x", null), "missed_checkout"],
    ["past working day, nothing", "2026-12-09", false, null, "absent"],
    ["today, nothing yet", today, false, null, "not_checked_in"],
    ["weekly off, nothing", "2026-12-06", true, null, "weekly_off"],
    ["admin marked absent", "2026-12-09", false, rec("x", "y", "absent"), "absent"],
    ["admin marked present with no check-in", "2026-12-08", false, rec(null, null, "present"), "present"],
  ] as const)("%s → %s", (_label, date, off, record, expected) => {
    expect(dayStatus({ date, today, isWeeklyOff: off, record })).toBe(expected);
  });
});

describe("months", () => {
  it("validates and moves between months", () => {
    expect(isMonth("2026-12")).toBe(true);
    expect(isMonth("2026-13")).toBe(false);
    expect(isMonth("../x")).toBe(false);
    expect(shiftMonth("2026-12", 1)).toBe("2027-01");
    expect(shiftMonth("2026-01", -1)).toBe("2025-12");
    expect(monthLabel("2026-12")).toBe("December 2026");
  });

  it("lists days newest first, within the bounds, with weekdays", () => {
    const days = datesInMonth("2026-12", "2026-12-03", "2026-12-07");
    expect(days.map((d) => d.date)).toEqual(["2026-12-07", "2026-12-06", "2026-12-05", "2026-12-04", "2026-12-03"]);
    expect(days[0]!.weekday).toBe(1); // 7 Dec 2026 is a Monday
    expect(datesInMonth("2027-02", "2000-01-01", "2999-01-01")).toHaveLength(28);
  });
});

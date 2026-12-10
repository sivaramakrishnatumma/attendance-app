import { describe, expect, it } from "vitest";
import { datesBetween, daysBetween, isDate } from "@/lib/attendance/status";
import { csvCell, csvFile } from "@/lib/csv";

describe("csv", () => {
  it("quotes only when needed", () => {
    expect(csvCell("Priya Sharma")).toBe("Priya Sharma");
    expect(csvCell('Ravi "RK" Kumar')).toBe('"Ravi ""RK"" Kumar"');
    expect(csvCell("a,b")).toBe('"a,b"');
    expect(csvCell(null)).toBe("");
    expect(csvCell(42)).toBe("42");
  });

  it("neutralises spreadsheet formulas", () => {
    expect(csvCell("=HYPERLINK(\"http://x\")")).toBe("\"'=HYPERLINK(\"\"http://x\"\")\"");
    expect(csvCell("+91 98765")).toBe("'+91 98765");
    expect(csvCell("@sum")).toBe("'@sum");
  });

  it("builds a file Excel opens as UTF-8", () => {
    const file = csvFile(["A", "B"], [[1, "x"]]);
    expect(file.startsWith("﻿A,B\r\n1,x\r\n")).toBe(true);
  });
});

describe("date ranges", () => {
  it("validates real dates only", () => {
    expect(isDate("2026-12-10")).toBe(true);
    expect(isDate("2026-02-30")).toBe(false);
    expect(isDate("10-12-2026")).toBe(false);
  });

  it("lists days newest first across a month boundary", () => {
    expect(datesBetween("2026-11-29", "2026-12-02").map((d) => d.date)).toEqual([
      "2026-12-02",
      "2026-12-01",
      "2026-11-30",
      "2026-11-29",
    ]);
    expect(datesBetween("2026-12-05", "2026-12-04")).toEqual([]);
    expect(daysBetween("2026-01-01", "2026-12-31")).toBe(365);
  });
});

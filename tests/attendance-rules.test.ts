import { describe, expect, it } from "vitest";
import { attendanceMessage, distanceMeters, formatWorked, judgeLocation, officeDay } from "@/lib/attendance/rules";

const office = { lat: 12.971599, lng: 77.594566, radiusM: 150, maxAccuracyM: 50 };

describe("distance", () => {
  it("is zero at the same point", () => {
    expect(distanceMeters(office.lat, office.lng, office.lat, office.lng)).toBe(0);
  });

  it("matches known distances", () => {
    // 0.001° of latitude ≈ 111.2 m
    expect(Math.round(distanceMeters(12.971599, 77.594566, 12.972599, 77.594566))).toBe(111);
    // Bengaluru MG Road → Mumbai CST ≈ 845 km
    expect(Math.round(distanceMeters(12.9716, 77.5946, 18.9398, 72.8355) / 1000)).toBeGreaterThan(830);
  });
});

describe("location rules", () => {
  const now = 1_765_000_000_000;
  const at = (dLat: number, accuracyM = 12, age = 2_000) => ({
    lat: office.lat + dLat,
    lng: office.lng,
    accuracyM,
    takenAt: now - age,
    signedAt: now,
    office,
  });

  it("accepts a fresh, accurate reading inside the radius", () => {
    expect(judgeLocation(at(0.0003))).toEqual({ ok: true, distanceM: 33 });
  });

  it("rejects outside the radius, with the distance", () => {
    expect(judgeLocation(at(0.0037))).toEqual({ ok: false, code: "outside_area", distanceM: 411 });
  });

  it("checks accuracy before distance", () => {
    expect(judgeLocation(at(0.0037, 85)).ok === false && judgeLocation(at(0.0037, 85))).toMatchObject({ code: "low_accuracy" });
  });

  it("rejects a reading older than 30 seconds", () => {
    expect(judgeLocation(at(0, 12, 31_000))).toMatchObject({ ok: false, code: "stale_location" });
    expect(judgeLocation(at(0, 12, 29_000))).toMatchObject({ ok: true });
  });

  it("accepts exactly on the edge", () => {
    expect(judgeLocation({ ...at(0), office: { ...office, radiusM: 0 } })).toMatchObject({ ok: true });
    expect(judgeLocation(at(0, 50))).toMatchObject({ ok: true });
  });
});

describe("office days", () => {
  it("uses the office time zone, not UTC", () => {
    // 20:00 UTC on Fri 11 Dec 2026 is 01:30 on Sat 12 Dec in India.
    expect(officeDay(new Date("2026-12-11T20:00:00Z"), "Asia/Kolkata")).toEqual({ date: "2026-12-12", weekday: 6 });
    expect(officeDay(new Date("2026-12-11T18:00:00Z"), "Asia/Kolkata")).toEqual({ date: "2026-12-11", weekday: 5 });
  });
});

describe("signed message", () => {
  it("is stable and covers every field", () => {
    const base = { action: "check_in" as const, nonce: "n", deviceId: "d", lat: 12.9716, lng: 77.5946, accuracyM: 12.5, takenAt: 1, signedAt: 2 };
    expect(attendanceMessage(base)).toBe('["attendance-app","check_in","n","d",12.9716,77.5946,12.5,1,2]');
    expect(attendanceMessage({ ...base, lat: 12.97161 })).not.toBe(attendanceMessage(base));
    expect(attendanceMessage({ ...base, action: "check_out" })).not.toBe(attendanceMessage(base));
  });
});

describe("worked time", () => {
  it("formats minutes", () => {
    expect(formatWorked(558)).toBe("9h 18m");
    expect(formatWorked(5)).toBe("0h 05m");
    expect(formatWorked(null)).toBe("—");
  });
});

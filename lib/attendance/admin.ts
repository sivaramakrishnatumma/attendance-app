import "server-only";
import { and, asc, desc, eq, gte, inArray, lte, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { officeDay } from "./rules";
import { countsAsPresent, datesBetween, dayStatus, type DayStatus } from "./status";

const { employees, attendance, attendanceCorrections } = schema;

export type AdminRow = {
  date: string;
  employeeId: string;
  name: string;
  email: string;
  status: DayStatus;
  corrected: boolean;
  checkInAt: Date | null;
  checkOutAt: Date | null;
  workedMinutes: number | null;
  checkInDistanceM: number | null;
  checkInAccuracyM: number | null;
  checkOutDistanceM: number | null;
  checkOutAccuracyM: number | null;
};

export type RangeTotals = {
  workingDays: number;
  present: number;
  missedCheckout: number;
  absent: number;
  workedMinutes: number;
};

type Settings = { timezone: string; weeklyOffs: number[] };

/**
 * One row per employee per day in the range (newest day first, then by name), for every
 * employee who was on the roll that day. Weekly offs with no record are left out.
 */
export async function attendanceRows(input: {
  from: string;
  to: string;
  employeeId?: string | null;
  settings: Settings;
  now?: Date;
}): Promise<{ rows: AdminRow[]; totals: RangeTotals }> {
  const { from, settings } = input;
  const today = officeDay(input.now ?? new Date(), settings.timezone).date;
  const to = input.to > today ? today : input.to;

  const people = await db()
    .select({
      id: employees.id,
      name: employees.name,
      email: employees.email,
      createdAt: employees.createdAt,
      deactivatedAt: employees.deactivatedAt,
    })
    .from(employees)
    .where(input.employeeId ? eq(employees.id, input.employeeId) : undefined)
    .orderBy(asc(employees.name));
  if (people.length === 0 || to < from) return { rows: [], totals: emptyTotals() };

  const records = await db()
    .select({
      id: attendance.id,
      employeeId: attendance.employeeId,
      workDate: attendance.workDate,
      checkInAt: attendance.checkInAt,
      checkOutAt: attendance.checkOutAt,
      workedMinutes: attendance.workedMinutes,
      statusOverride: attendance.statusOverride,
      checkInDistanceM: attendance.checkInDistanceM,
      checkInAccuracyM: attendance.checkInAccuracyM,
      checkOutDistanceM: attendance.checkOutDistanceM,
      checkOutAccuracyM: attendance.checkOutAccuracyM,
      corrected: sql<boolean>`exists (select 1 from "attendance_corrections" c where c.attendance_id = "attendance"."id")`,
    })
    .from(attendance)
    .where(
      and(
        gte(attendance.workDate, from),
        lte(attendance.workDate, to),
        inArray(
          attendance.employeeId,
          people.map((p) => p.id),
        ),
      ),
    );
  const byKey = new Map(records.map((r) => [`${r.employeeId}|${r.workDate}`, r]));

  const span = people.map((p) => ({
    ...p,
    first: officeDay(p.createdAt, settings.timezone).date,
    // The day they were deactivated is no longer a working day for them.
    last: p.deactivatedAt ? officeDay(p.deactivatedAt, settings.timezone).date : null,
  }));

  const rows: AdminRow[] = [];
  const totals = emptyTotals();
  for (const { date, weekday } of datesBetween(from, to)) {
    const off = settings.weeklyOffs.includes(weekday);
    if (!off) totals.workingDays++;
    for (const p of span) {
      if (date < p.first || (p.last && date >= p.last)) continue;
      const r = byKey.get(`${p.id}|${date}`) ?? null;
      const status = dayStatus({ date, today, isWeeklyOff: off, record: r });
      if (status === "weekly_off") continue;
      rows.push({
        date,
        employeeId: p.id,
        name: p.name,
        email: p.email,
        status,
        corrected: r?.corrected ?? false,
        checkInAt: r?.checkInAt ?? null,
        checkOutAt: r?.checkOutAt ?? null,
        workedMinutes: status === "absent" ? null : (r?.workedMinutes ?? null),
        checkInDistanceM: r?.checkInDistanceM ?? null,
        checkInAccuracyM: r?.checkInAccuracyM ?? null,
        checkOutDistanceM: r?.checkOutDistanceM ?? null,
        checkOutAccuracyM: r?.checkOutAccuracyM ?? null,
      });
      if (countsAsPresent(status)) totals.present++;
      if (status === "missed_checkout") totals.missedCheckout++;
      if (status === "absent") totals.absent++;
      if (status !== "absent") totals.workedMinutes += r?.workedMinutes ?? 0;
    }
  }
  return { rows, totals };
}

function emptyTotals(): RangeTotals {
  return { workingDays: 0, present: 0, missedCheckout: 0, absent: 0, workedMinutes: 0 };
}

export type TodayStats = {
  date: string;
  isWorkingDay: boolean;
  active: number;
  present: number;
  checkedInNow: number;
  checkedOut: number;
  notCheckedIn: number;
};

/** The admin Today counts, from today's rows. */
export function todayStats(rows: AdminRow[], date: string, isWorkingDay: boolean, active: number): TodayStats {
  const today = rows.filter((r) => r.date === date);
  return {
    date,
    isWorkingDay,
    active,
    present: today.filter((r) => countsAsPresent(r.status)).length,
    checkedInNow: today.filter((r) => r.status === "checked_in").length,
    checkedOut: today.filter((r) => r.status === "present" && r.checkOutAt).length,
    notCheckedIn: today.filter((r) => r.status === "not_checked_in").length,
  };
}

export type CorrectionEntry = {
  id: string;
  workDate: string;
  before: Record<string, unknown>;
  after: Record<string, unknown>;
  reason: string;
  createdBy: string;
  createdAt: Date;
};

/** An employee's most recent corrections, newest first. */
export async function correctionsFor(employeeId: string, limit = 20): Promise<CorrectionEntry[]> {
  return db()
    .select({
      id: attendanceCorrections.id,
      workDate: attendance.workDate,
      before: sql<Record<string, unknown>>`${attendanceCorrections.before}`,
      after: sql<Record<string, unknown>>`${attendanceCorrections.after}`,
      reason: attendanceCorrections.reason,
      createdBy: attendanceCorrections.createdBy,
      createdAt: attendanceCorrections.createdAt,
    })
    .from(attendanceCorrections)
    .innerJoin(attendance, eq(attendance.id, attendanceCorrections.attendanceId))
    .where(eq(attendance.employeeId, employeeId))
    .orderBy(desc(attendanceCorrections.createdAt))
    .limit(limit);
}

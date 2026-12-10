import "server-only";
import { and, eq, gte, lt } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { officeDay } from "./rules";
import { countsAsPresent, datesInMonth, dayStatus, shiftMonth, type DayStatus } from "./status";

export type HistoryDay = {
  date: string;
  weekday: number;
  status: DayStatus;
  checkInAt: string | null;
  checkOutAt: string | null;
  workedMinutes: number | null;
};

export type MonthHistory = {
  month: string;
  days: HistoryDay[];
  totals: { present: number; missedCheckout: number; absent: number; workedMinutes: number };
};

/** One employee's month, newest day first, from the day they were added up to today. */
export async function getMonthHistory(input: {
  employeeId: string;
  employeeCreatedAt: Date;
  month: string; // YYYY-MM
  settings: { timezone: string; weeklyOffs: number[] };
  now?: Date;
}): Promise<MonthHistory> {
  const { employeeId, month, settings } = input;
  const now = input.now ?? new Date();
  const today = officeDay(now, settings.timezone).date;
  const firstDay = officeDay(input.employeeCreatedAt, settings.timezone).date;

  const { attendance } = schema;
  const rows = await db()
    .select()
    .from(attendance)
    .where(
      and(
        eq(attendance.employeeId, employeeId),
        gte(attendance.workDate, `${month}-01`),
        lt(attendance.workDate, `${shiftMonth(month, 1)}-01`),
      ),
    );
  const byDate = new Map(rows.map((r) => [r.workDate, r]));

  const days: HistoryDay[] = datesInMonth(month, firstDay, today).map(({ date, weekday }) => {
    const r = byDate.get(date) ?? null;
    const status = dayStatus({ date, today, isWeeklyOff: settings.weeklyOffs.includes(weekday), record: r });
    return {
      date,
      weekday,
      status,
      checkInAt: r?.checkInAt?.toISOString() ?? null,
      checkOutAt: r?.checkOutAt?.toISOString() ?? null,
      workedMinutes: status === "absent" ? null : (r?.workedMinutes ?? null),
    };
  });

  const totals = { present: 0, missedCheckout: 0, absent: 0, workedMinutes: 0 };
  for (const d of days) {
    if (countsAsPresent(d.status)) totals.present++;
    if (d.status === "missed_checkout") totals.missedCheckout++;
    if (d.status === "absent") totals.absent++;
    totals.workedMinutes += d.workedMinutes ?? 0;
  }
  return { month, days, totals };
}

import "server-only";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import type { AttendanceAction } from "./rules";
import { officeDay } from "./rules";

export type TodayRecord = {
  workDate: string;
  isWorkingDay: boolean;
  checkInAt: string | null;
  checkOutAt: string | null;
  workedMinutes: number | null;
  checkInDistanceM: number | null;
  checkInAccuracyM: number | null;
};

/** Today's record for an employee, in the office's time zone. */
export async function getToday(
  employeeId: string,
  settings: { timezone: string; weeklyOffs: number[] },
  now = new Date(),
): Promise<TodayRecord> {
  const { date, weekday } = officeDay(now, settings.timezone);
  const { attendance } = schema;
  const [row] = await db()
    .select()
    .from(attendance)
    .where(and(eq(attendance.employeeId, employeeId), eq(attendance.workDate, date)))
    .limit(1);
  return {
    workDate: date,
    isWorkingDay: !settings.weeklyOffs.includes(weekday),
    checkInAt: row?.checkInAt?.toISOString() ?? null,
    checkOutAt: row?.checkOutAt?.toISOString() ?? null,
    workedMinutes: row?.workedMinutes ?? null,
    checkInDistanceM: row?.checkInDistanceM ?? null,
    checkInAccuracyM: row?.checkInAccuracyM ?? null,
  };
}

/** Records a rejected attempt for administrator review. Never throws. */
export async function logAttempt(entry: {
  employeeId: string;
  deviceId?: string | null;
  action: AttendanceAction;
  reasonCode: string;
  lat?: number | null;
  lng?: number | null;
  accuracyM?: number | null;
  distanceM?: number | null;
  ip: string;
}): Promise<void> {
  try {
    await db()
      .insert(schema.attendanceAttempts)
      .values({
        employeeId: entry.employeeId,
        deviceId: entry.deviceId ?? null,
        action: entry.action,
        reasonCode: entry.reasonCode,
        lat: entry.lat ?? null,
        lng: entry.lng ?? null,
        accuracyM: entry.accuracyM ?? null,
        distanceM: entry.distanceM ?? null,
        ip: entry.ip,
      });
  } catch (error) {
    console.error("attempt log write failed", error);
  }
}

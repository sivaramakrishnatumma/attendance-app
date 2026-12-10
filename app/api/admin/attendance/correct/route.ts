import { and, eq, sql } from "drizzle-orm";
import { audit } from "@/lib/audit";
import { correctionInput, minutesBetween } from "@/lib/attendance/correction";
import { officeDay } from "@/lib/attendance/rules";
import { dayStatus } from "@/lib/attendance/status";
import { adminApi } from "@/lib/auth/guards";
import { db, schema } from "@/lib/db";
import { getEmployee } from "@/lib/employees";
import { env } from "@/lib/env";
import { clientIp, fail, ok, readBody } from "@/lib/http";
import { getOfficeSettings } from "@/lib/settings";

const { attendance, attendanceCorrections } = schema;

/**
 * Admin correction of one employee-day. The record is changed, and a correction row keeps the
 * values before and after, the reason and who made it. Original GPS details stay on the record.
 */
export async function POST(request: Request) {
  const { error } = await adminApi(request);
  if (error) return error;
  const parsed = await readBody(request, correctionInput);
  if (parsed.error) return parsed.error;
  const input = parsed.data;

  const [employee, settings] = await Promise.all([getEmployee(input.employeeId), getOfficeSettings()]);
  if (!employee) return fail(404, "not_found", "This employee no longer exists.");
  const tz = settings.timezone;
  const today = officeDay(new Date(), tz).date;
  const firstDay = officeDay(employee.createdAt, tz).date;
  if (input.date > today) return fail(400, "future", "You can't correct a day that hasn't happened yet.");
  if (input.date < firstDay) return fail(400, "before_joining", "This day is before the employee was added.");
  if (input.status === "present" && input.date === today && input.checkIn) {
    const nowHm = new Date().toLocaleTimeString("en-GB", { timeZone: tz, hour: "2-digit", minute: "2-digit", hour12: false });
    if (input.checkIn > nowHm || (input.checkOut && input.checkOut > nowHm)) {
      return fail(400, "future_time", "Times later than now can't be entered for today.");
    }
  }

  const at = (hm: string | null) => (hm ? sql`((${input.date})::date + (${hm})::time) at time zone ${tz}` : null);
  const weekday = new Date(`${input.date}T00:00:00Z`).getUTCDay();
  const isWeeklyOff = settings.weeklyOffs.includes(weekday);

  const outcome = await db().transaction(async (tx) => {
    const [row] = await tx
      .select()
      .from(attendance)
      .where(and(eq(attendance.employeeId, input.employeeId), eq(attendance.workDate, input.date)))
      .for("update")
      .limit(1);

    const snapshot = (r: typeof row | null) => ({
      status: dayStatus({ date: input.date, today, isWeeklyOff, record: r ?? null }),
      checkInAt: r?.checkInAt?.toISOString() ?? null,
      checkOutAt: r?.checkOutAt?.toISOString() ?? null,
      workedMinutes: r?.workedMinutes ?? null,
    });
    const before = snapshot(row ?? null);

    const values =
      input.status === "absent"
        ? { statusOverride: "absent" as const }
        : {
            statusOverride: "present" as const,
            checkInAt: at(input.checkIn),
            checkOutAt: at(input.checkOut),
            workedMinutes: input.checkIn && input.checkOut ? minutesBetween(input.checkIn, input.checkOut) : null,
          };

    if (!row && input.status === "absent") return { kind: "unchanged" as const };

    const [saved] = row
      ? await tx
          .update(attendance)
          .set({ ...values, updatedAt: sql`now()` })
          .where(eq(attendance.id, row.id))
          .returning()
      : await tx
          .insert(attendance)
          .values({ employeeId: input.employeeId, workDate: input.date, ...values })
          .returning();
    const after = snapshot(saved!);
    if (JSON.stringify(after) === JSON.stringify(before)) return { kind: "unchanged" as const };

    await tx.insert(attendanceCorrections).values({
      attendanceId: saved!.id,
      before,
      after,
      reason: input.reason,
      createdBy: env().ADMIN_USERNAME,
    });
    return { kind: "saved" as const, id: saved!.id, before, after };
  });

  if (outcome.kind === "unchanged") {
    return fail(400, "unchanged", "Nothing would change. Edit a time or the status first.");
  }
  await audit({
    actor: { type: "admin", id: env().ADMIN_USERNAME },
    action: "attendance.corrected",
    targetType: "attendance",
    targetId: outcome.id,
    details: { employeeId: input.employeeId, date: input.date, before: outcome.before, after: outcome.after, reason: input.reason },
    ip: clientIp(request),
  });
  return ok({ id: outcome.id });
}

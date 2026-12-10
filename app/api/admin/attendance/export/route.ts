import { audit } from "@/lib/audit";
import { attendanceRows } from "@/lib/attendance/admin";
import { parseRange } from "@/lib/attendance/range";
import { officeDay } from "@/lib/attendance/rules";
import { STATUS_LABEL } from "@/lib/attendance/status";
import { adminApi } from "@/lib/auth/guards";
import { csvFile } from "@/lib/csv";
import { env } from "@/lib/env";
import { clientIp } from "@/lib/http";
import { getOfficeSettings } from "@/lib/settings";

/** CSV of the same rows the Attendance page shows, for the same filters. */
export async function GET(request: Request) {
  const { error } = await adminApi(request);
  if (error) return error;
  const settings = await getOfficeSettings();
  const now = new Date();
  const today = officeDay(now, settings.timezone).date;
  const params = Object.fromEntries(new URL(request.url).searchParams);
  const q = parseRange(params, today);
  const { rows } = await attendanceRows({ from: q.from, to: q.to, employeeId: q.employeeId, settings, now });

  const time = (d: Date | null) =>
    d ? d.toLocaleTimeString("en-IN", { timeZone: settings.timezone, hour: "2-digit", minute: "2-digit", hour12: false }) : "";
  const hours = (m: number | null) => (m === null ? "" : (m / 60).toFixed(2));
  const round = (n: number | null) => (n === null ? "" : Math.round(n));

  const body = csvFile(
    [
      "Date",
      "Employee",
      "Email",
      "Check-in",
      "Check-out",
      "Hours",
      "Status",
      "Corrected",
      "Check-in distance (m)",
      "Check-in accuracy (m)",
      "Check-out distance (m)",
      "Check-out accuracy (m)",
    ],
    rows.map((r) => [
      r.date,
      r.name,
      r.email,
      time(r.checkInAt),
      time(r.checkOutAt),
      hours(r.workedMinutes),
      STATUS_LABEL[r.status],
      r.corrected ? "Yes" : "No",
      round(r.checkInDistanceM),
      round(r.checkInAccuracyM),
      round(r.checkOutDistanceM),
      round(r.checkOutAccuracyM),
    ]),
  );

  await audit({
    actor: { type: "admin", id: env().ADMIN_USERNAME },
    action: "attendance.exported",
    details: { from: q.from, to: q.to, employeeId: q.employeeId, rows: rows.length },
    ip: clientIp(request),
  });

  return new Response(body, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="attendance-${q.from}-to-${q.to}.csv"`,
      "cache-control": "no-store",
    },
  });
}

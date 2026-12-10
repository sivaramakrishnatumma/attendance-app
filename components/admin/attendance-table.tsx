import Link from "next/link";
import type { AdminRow } from "@/lib/attendance/admin";
import { formatWorked } from "@/lib/attendance/rules";
import { STATUS_LABEL, type DayStatus } from "@/lib/attendance/status";

const CHIP: Record<DayStatus, string> = {
  present: "bg-brand-soft text-good",
  checked_in: "bg-[#eff8ff] text-[#175cd3]",
  missed_checkout: "bg-danger-soft text-danger",
  absent: "bg-[#f2f4f7] text-[#344054]",
  not_checked_in: "bg-white text-muted ring-1 ring-line",
  weekly_off: "bg-[#f2f4f7] text-muted",
};

export function StatusChip({ status, corrected }: { status: DayStatus; corrected?: boolean }) {
  return (
    <span className={`rounded-full px-2 py-[3px] text-xs font-semibold whitespace-nowrap ${CHIP[status]}`}>
      {STATUS_LABEL[status]}
      {corrected ? " · corrected" : ""}
    </span>
  );
}

export function timeIn(timezone: string) {
  return (d: Date | null) =>
    d ? d.toLocaleTimeString("en-IN", { timeZone: timezone, hour: "2-digit", minute: "2-digit", hour12: false }) : "—";
}

export function dayLabel(date: string) {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
}

/** The attendance table used on Today and Attendance. */
export function AttendanceTable({
  rows,
  timezone,
  showDate = true,
}: {
  rows: AdminRow[];
  timezone: string;
  showDate?: boolean;
}) {
  const t = timeIn(timezone);
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[760px] border-collapse text-sm">
        <thead>
          <tr className="bg-[#f9fafb] text-left text-xs text-muted">
            {showDate ? <th className="px-4 py-2.5 font-semibold">Date</th> : null}
            <th className="px-4 py-2.5 font-semibold">Employee</th>
            <th className="px-4 py-2.5 font-semibold">In</th>
            <th className="px-4 py-2.5 font-semibold">Out</th>
            <th className="px-4 py-2.5 font-semibold">Hours</th>
            <th className="px-4 py-2.5 font-semibold">Status</th>
            <th className="px-4 py-2.5 text-right font-semibold">Action</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={`${r.employeeId}-${r.date}`} className="border-t border-[#f2f4f7]">
              {showDate ? <td className="px-4 py-[11px] whitespace-nowrap text-muted">{dayLabel(r.date)}</td> : null}
              <td className="px-4 py-[11px]">
                <div className="font-medium">{r.name}</div>
                <div className="text-xs text-muted">{r.email}</div>
              </td>
              <td className="px-4 py-[11px]">{t(r.checkInAt)}</td>
              <td className="px-4 py-[11px]">{t(r.checkOutAt)}</td>
              <td className="px-4 py-[11px]">{formatWorked(r.workedMinutes)}</td>
              <td className="px-4 py-[11px]">
                <StatusChip status={r.status} corrected={r.corrected} />
              </td>
              <td className="px-4 py-[11px] text-right">
                <Link
                  href={`/admin/employees/${r.employeeId}?month=${r.date.slice(0, 7)}&correct=${r.date}#attendance`}
                  className="text-[13px] font-medium"
                >
                  {r.status === "not_checked_in" || r.status === "checked_in" ? "View" : "Correct"}
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

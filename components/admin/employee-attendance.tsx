import Link from "next/link";
import { CorrectionPanel } from "@/components/admin/correction-panel";
import { StatusChip, dayLabel, timeIn } from "@/components/admin/attendance-table";
import { attendanceRows, correctionsFor, type CorrectionEntry } from "@/lib/attendance/admin";
import { formatWorked, officeDay } from "@/lib/attendance/rules";
import { STATUS_LABEL, isDate, isMonth, monthLabel, monthOf, shiftMonth, type DayStatus } from "@/lib/attendance/status";
import { getOfficeSettings } from "@/lib/settings";

/** A4: the employee's month with locations, the correction panel and the correction history. */
export async function AttendanceSection({
  employee,
  month: askedMonth,
  correct,
}: {
  employee: { id: string; name: string; createdAt: Date };
  month?: string;
  correct?: string;
}) {
  const settings = await getOfficeSettings();
  const tz = settings.timezone;
  const now = new Date();
  const today = officeDay(now, tz).date;
  const firstDay = officeDay(employee.createdAt, tz).date;
  const thisMonth = monthOf(today);
  const firstMonth = monthOf(firstDay);
  const month = isMonth(askedMonth) && askedMonth <= thisMonth && askedMonth >= firstMonth ? askedMonth : thisMonth;
  const from = `${month}-01` < firstDay ? firstDay : `${month}-01`;
  const to = `${shiftMonth(month, 1)}-01`;
  const lastDay = new Date(Date.parse(`${to}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);

  const [{ rows, totals }, corrections] = await Promise.all([
    attendanceRows({ from, to: lastDay, employeeId: employee.id, settings, now }),
    correctionsFor(employee.id),
  ]);

  const t = timeIn(tz);
  const base = `/admin/employees/${employee.id}`;
  const monthHref = (m: string) => `${base}?month=${m}#attendance`;
  const selected = correct && isDate(correct) ? rows.find((r) => r.date === correct) : undefined;
  const hm = (d: Date | null) => (d ? t(d) : "");
  const where = (dist: number | null, acc: number | null) =>
    dist === null ? "—" : `${Math.round(dist)} m · ±${Math.round(acc ?? 0)} m`;

  return (
    <section id="attendance" className="flex scroll-mt-6 flex-wrap items-start gap-4">
      <div className="min-w-0 flex-[999_1_520px] rounded-[14px] border border-line bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 p-4">
          <div className="flex items-center gap-1">
            {month > firstMonth ? (
              <Link href={monthHref(shiftMonth(month, -1))} aria-label="Previous month" className="px-2 text-lg no-underline">
                ‹
              </Link>
            ) : null}
            <h2 className="text-base font-semibold">{monthLabel(month)}</h2>
            {month < thisMonth ? (
              <Link href={monthHref(shiftMonth(month, 1))} aria-label="Next month" className="px-2 text-lg no-underline">
                ›
              </Link>
            ) : null}
          </div>
          <div className="flex items-center gap-3">
            <span className="text-[13px] text-muted">
              {totals.present} present · {totals.missedCheckout} missed · {totals.absent} absent ·{" "}
              {formatWorked(totals.workedMinutes)}
            </span>
            <a
              href={`/api/admin/attendance/export?${new URLSearchParams({ from, to: lastDay, employee: employee.id })}`}
              className="rounded-lg border border-field bg-white px-3 py-1.5 text-[13px] font-medium text-[#344054] no-underline"
            >
              Export CSV
            </a>
          </div>
        </div>
        {rows.length === 0 ? (
          <p className="px-4 pb-5 text-sm text-muted">No working days in this month yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-sm">
              <thead>
                <tr className="bg-[#f9fafb] text-left text-xs text-muted">
                  <th className="px-4 py-2.5 font-semibold">Date</th>
                  <th className="px-4 py-2.5 font-semibold">In</th>
                  <th className="px-4 py-2.5 font-semibold">Out</th>
                  <th className="px-4 py-2.5 font-semibold">Hours</th>
                  <th className="px-4 py-2.5 font-semibold">Check-in location</th>
                  <th className="px-4 py-2.5 font-semibold">Status</th>
                  <th className="px-4 py-2.5" />
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.date} className={`border-t border-[#f2f4f7] ${r.date === selected?.date ? "bg-brand-soft" : ""}`}>
                    <td className="px-4 py-3 font-medium whitespace-nowrap">{dayLabel(r.date)}</td>
                    <td className="px-4 py-3">{t(r.checkInAt)}</td>
                    <td className="px-4 py-3">{t(r.checkOutAt)}</td>
                    <td className="px-4 py-3">{formatWorked(r.workedMinutes)}</td>
                    <td className="px-4 py-3 text-muted" title={r.checkOutDistanceM !== null ? `Check-out: ${where(r.checkOutDistanceM, r.checkOutAccuracyM)}` : undefined}>
                      {where(r.checkInDistanceM, r.checkInAccuracyM)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusChip status={r.status} corrected={r.corrected} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link href={`${base}?month=${month}&correct=${r.date}#attendance`} className="text-[13px] font-medium">
                        Correct
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <aside className="flex min-w-0 flex-[1_1_340px] flex-col gap-4">
        {selected ? (
          <CorrectionPanel
            key={selected.date}
            employeeId={employee.id}
            date={selected.date}
            dateLabel={dayLabel(selected.date)}
            original={`in ${t(selected.checkInAt)} · out ${t(selected.checkOutAt)} · ${STATUS_LABEL[selected.status]}`}
            initial={{
              // Most corrections fill in missing times, so the form starts on Present with what is known.
              status: "present",
              checkIn: hm(selected.checkInAt),
              checkOut: hm(selected.checkOutAt),
            }}
            closeHref={`${base}?month=${month}#attendance`}
          />
        ) : (
          <p className="rounded-[14px] border border-dashed border-field bg-white p-5 text-sm text-muted">
            Choose <strong>Correct</strong> on a day to change its times or status. A reason is required, and the original
            values are kept.
          </p>
        )}
        <CorrectionHistory entries={corrections} timezone={tz} />
      </aside>
    </section>
  );
}

function CorrectionHistory({ entries, timezone }: { entries: CorrectionEntry[]; timezone: string }) {
  const t = (iso: unknown) =>
    typeof iso === "string"
      ? new Date(iso).toLocaleTimeString("en-IN", { timeZone: timezone, hour: "2-digit", minute: "2-digit", hour12: false })
      : "—";
  const describe = (v: Record<string, unknown>) => {
    const label = STATUS_LABEL[v.status as DayStatus] ?? String(v.status);
    return v.checkInAt ? `${label} (${t(v.checkInAt)}–${t(v.checkOutAt)})` : label;
  };
  return (
    <section className="flex flex-col gap-2.5 rounded-[14px] border border-line bg-white p-5">
      <h3 className="text-xs font-semibold tracking-wide text-muted uppercase">Correction history</h3>
      {entries.length === 0 ? (
        <p className="text-[13px] text-muted">No corrections yet.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {entries.map((c) => (
            <li key={c.id} className="text-[13px] leading-[19px] text-[#344054]">
              <strong>{dayLabel(c.workDate)}</strong> · {describe(c.before)} → {describe(c.after)}
              <div className="text-muted">
                &ldquo;{c.reason}&rdquo; — {c.createdBy},{" "}
                {c.createdAt.toLocaleString("en-IN", { timeZone: timezone, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false })}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

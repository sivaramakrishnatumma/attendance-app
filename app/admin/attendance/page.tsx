import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AttendanceTable } from "@/components/admin/attendance-table";
import { AdminShell } from "@/components/admin-shell";
import { AdminTableSkeleton } from "@/components/skeletons";
import { attendanceRows } from "@/lib/attendance/admin";
import { PAGE_SIZE, parseRange } from "@/lib/attendance/range";
import { officeDay } from "@/lib/attendance/rules";
import { requireAdminPage } from "@/lib/auth/guards";
import { listEmployees } from "@/lib/employees";
import { getOfficeSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "Attendance" };

export default function AttendancePage(props: PageProps<"/admin/attendance">) {
  return (
    <Suspense fallback={<AdminTableSkeleton active="/admin/attendance" />}>
      <Attendance {...props} />
    </Suspense>
  );
}

async function Attendance({ searchParams }: PageProps<"/admin/attendance">) {
  await requireAdminPage();
  const settings = await getOfficeSettings();
  const now = new Date();
  const today = officeDay(now, settings.timezone).date;
  const q = parseRange(await searchParams, today);
  const [{ rows, totals }, people] = await Promise.all([
    attendanceRows({ from: q.from, to: q.to, employeeId: q.employeeId, settings, now }),
    listEmployees("all", ""),
  ]);

  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const page = Math.min(q.page, pages);
  const shown = rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const base = new URLSearchParams({ from: q.from, to: q.to, ...(q.employeeId ? { employee: q.employeeId } : {}) });
  const pageHref = (n: number) => `/admin/attendance?${new URLSearchParams({ ...Object.fromEntries(base), page: String(n) })}`;
  const field = "h-10 rounded-lg border border-field bg-white px-3 text-sm";
  const hours = Math.round(totals.workedMinutes / 60).toLocaleString("en-IN");

  return (
    <AdminShell active="/admin/attendance">
      <h1 className="text-[26px] font-bold">Attendance</h1>

      <form action="/admin/attendance" className="flex flex-wrap items-end gap-2.5">
        <div className="flex flex-col gap-1">
          <label htmlFor="from" className="text-xs font-medium text-muted">
            From
          </label>
          <input id="from" name="from" type="date" defaultValue={q.from} max={today} className={field} />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="to" className="text-xs font-medium text-muted">
            To
          </label>
          <input id="to" name="to" type="date" defaultValue={q.to} max={today} className={field} />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="employee" className="text-xs font-medium text-muted">
            Employee
          </label>
          <select id="employee" name="employee" defaultValue={q.employeeId ?? ""} className={`${field} w-[220px]`}>
            <option value="">All employees</option>
            {people.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
                {p.isActive ? "" : " (inactive)"}
              </option>
            ))}
          </select>
        </div>
        <button type="submit" className="h-10 rounded-lg bg-brand px-4 text-sm font-semibold text-white">
          Show
        </button>
        <a
          href={`/api/admin/attendance/export?${base}`}
          className="ml-auto flex h-10 items-center rounded-lg border border-field bg-white px-4 text-sm font-semibold text-[#344054] no-underline"
        >
          Export CSV
        </a>
      </form>

      {q.problem ? (
        <p role="status" className="text-sm text-warn">
          {q.problem}
        </p>
      ) : null}

      <p className="text-sm text-[#344054]">
        {totals.workingDays} working {totals.workingDays === 1 ? "day" : "days"} · <strong>{totals.present}</strong> present (
        <strong>{totals.missedCheckout}</strong> missed check-out) · <strong>{totals.absent}</strong> absent ·{" "}
        <strong>{hours}h</strong> worked
      </p>

      <section className="rounded-[14px] border border-line bg-white">
        {rows.length === 0 ? (
          <p className="p-5 text-sm text-muted">No attendance in this range.</p>
        ) : (
          <>
            <AttendanceTable rows={shown} timezone={settings.timezone} />
            <div className="flex items-center justify-between border-t border-[#f2f4f7] px-4 py-3 text-[13px] text-muted">
              <span>
                Showing {(page - 1) * PAGE_SIZE + 1}–{(page - 1) * PAGE_SIZE + shown.length} of {rows.length}
              </span>
              <div className="flex gap-2">
                {page > 1 ? (
                  <Link href={pageHref(page - 1)} className="rounded-lg border border-field bg-white px-3 py-1.5 font-medium text-[#344054] no-underline">
                    Previous
                  </Link>
                ) : null}
                {page < pages ? (
                  <Link href={pageHref(page + 1)} className="rounded-lg border border-field bg-white px-3 py-1.5 font-medium text-[#344054] no-underline">
                    Next
                  </Link>
                ) : null}
              </div>
            </div>
          </>
        )}
      </section>
    </AdminShell>
  );
}

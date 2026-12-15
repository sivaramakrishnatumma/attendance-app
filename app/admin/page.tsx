import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AttendanceTable } from "@/components/admin/attendance-table";
import { AdminShell } from "@/components/admin-shell";
import { AdminDashboardSkeleton } from "@/components/skeletons";
import { attendanceRows, todayStats } from "@/lib/attendance/admin";
import { officeDay } from "@/lib/attendance/rules";
import { requireAdminPage } from "@/lib/auth/guards";
import { countPendingDevices } from "@/lib/devices";
import { countEmployees } from "@/lib/employees";
import { getOfficeSettings, isOfficeLocationSet } from "@/lib/settings";

export const metadata: Metadata = { title: "Admin" };

export default function AdminTodayPage() {
  return (
    <Suspense fallback={<AdminDashboardSkeleton />}>
      <AdminToday />
    </Suspense>
  );
}

async function AdminToday() {
  await requireAdminPage();
  const settings = await getOfficeSettings();
  const now = new Date();
  const { date, weekday } = officeDay(now, settings.timezone);
  const isWorkingDay = !settings.weeklyOffs.includes(weekday);
  const [{ rows }, counts, pending] = await Promise.all([
    attendanceRows({ from: date, to: date, settings, now }),
    countEmployees(),
    countPendingDevices(),
  ]);
  const stats = todayStats(rows, date, isWorkingDay, counts.active);
  const heading = now.toLocaleString("en-IN", {
    timeZone: settings.timezone,
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });

  const tiles: { label: string; value: number; note: string; tone?: string }[] = [
    { label: "Active employees", value: stats.active, note: "On the roll" },
    { label: "Present", value: stats.present, note: "Checked in today", tone: "text-good" },
    { label: "Checked in now", value: stats.checkedInNow, note: "Not yet checked out" },
    { label: "Checked out", value: stats.checkedOut, note: "Done for the day" },
    { label: "Not checked in", value: stats.notCheckedIn, note: "Absent if none by midnight", tone: "text-danger" },
  ];

  return (
    <AdminShell active="/admin">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="text-sm text-muted">{heading}</div>
          <h1 className="mt-1 text-[26px] font-bold">Today</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          {pending > 0 ? (
            <Link
              href="/admin/devices"
              className="rounded-[10px] border border-[#fedf89] bg-warn-soft px-3.5 py-2.5 text-sm font-medium text-[#7a2e0e] no-underline"
            >
              {pending} device {pending === 1 ? "request" : "requests"} waiting
            </Link>
          ) : null}
          {!isOfficeLocationSet(settings) ? (
            <Link
              href="/admin/settings"
              className="rounded-[10px] border border-[#fedf89] bg-warn-soft px-3.5 py-2.5 text-sm font-medium text-[#7a2e0e] no-underline"
            >
              Set the office location before employees can check in
            </Link>
          ) : null}
        </div>
      </div>

      {!isWorkingDay ? (
        <p className="rounded-[14px] border border-line bg-white p-5 text-sm text-muted">
          Today is a weekly off. Check-in is closed.
        </p>
      ) : (
        <>
          <div className="grid grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-3">
            {tiles.map((t) => (
              <div key={t.label} className="rounded-xl border border-line bg-white p-4">
                <div className="text-[13px] text-muted">{t.label}</div>
                <div className={`mt-1.5 text-[30px] font-bold ${t.tone ?? ""}`}>{t.value}</div>
                <div className="mt-0.5 text-xs text-muted">{t.note}</div>
              </div>
            ))}
          </div>
          <section className="rounded-[14px] border border-line bg-white">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-4">
              <h2 className="text-base font-semibold">Today&apos;s attendance</h2>
              <Link href="/admin/attendance" className="text-sm font-medium">
                Other dates and export →
              </Link>
            </div>
            {rows.length === 0 ? (
              <p className="p-5 text-sm text-muted">No active employees yet.</p>
            ) : (
              <AttendanceTable rows={rows} timezone={settings.timezone} showDate={false} />
            )}
          </section>
        </>
      )}
    </AdminShell>
  );
}

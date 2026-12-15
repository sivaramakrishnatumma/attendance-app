import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { TabBar } from "@/components/employee/tab-bar";
import { HistorySkeleton } from "@/components/skeletons";
import { getMonthHistory } from "@/lib/attendance/history";
import { formatWorked, officeDay } from "@/lib/attendance/rules";
import { isMonth, monthLabel, monthOf, shiftMonth, STATUS_LABEL, type DayStatus } from "@/lib/attendance/status";
import { requireEmployeePage } from "@/lib/auth/guards";
import { getEmployee } from "@/lib/employees";
import { getOfficeSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "My history" };

export default function HistoryPage(props: PageProps<"/history">) {
  return (
    <Suspense fallback={<HistorySkeleton />}>
      <History {...props} />
    </Suspense>
  );
}

const CHIP: Record<DayStatus, string> = {
  present: "bg-brand-soft text-good",
  checked_in: "bg-[#eff8ff] text-[#175cd3]",
  missed_checkout: "bg-danger-soft text-danger",
  absent: "bg-[#f2f4f7] text-[#344054]",
  not_checked_in: "bg-[#f2f4f7] text-muted",
  weekly_off: "bg-[#f2f4f7] text-muted",
};
const WEEKDAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

async function History({ searchParams }: PageProps<"/history">) {
  const session = await requireEmployeePage();
  const [employee, settings] = await Promise.all([getEmployee(session.id), getOfficeSettings()]);
  const now = new Date();
  const thisMonth = monthOf(officeDay(now, settings.timezone).date);
  const firstMonth = monthOf(officeDay(employee!.createdAt, settings.timezone).date);

  const asked = (await searchParams).month;
  const month = isMonth(asked) && asked <= thisMonth && asked >= firstMonth ? asked : thisMonth;
  const { days, totals } = await getMonthHistory({
    employeeId: session.id,
    employeeCreatedAt: employee!.createdAt,
    month,
    settings,
    now,
  });

  const time = (iso: string | null) =>
    iso ? new Date(iso).toLocaleTimeString("en-IN", { timeZone: settings.timezone, hour: "2-digit", minute: "2-digit", hour12: false }) : null;
  const prev = month > firstMonth ? shiftMonth(month, -1) : null;
  const next = month < thisMonth ? shiftMonth(month, 1) : null;
  const arrow = (target: string | null, label: string, path: string) =>
    target ? (
      <Link href={target === thisMonth ? "/history" : `/history?month=${target}`} aria-label={label} className="flex h-11 w-11 items-center justify-center">
        <svg className="h-5 w-5 text-[#344054]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d={path} />
        </svg>
      </Link>
    ) : (
      <span aria-hidden="true" className="flex h-11 w-11 items-center justify-center">
        <svg className="h-5 w-5 text-[#d0d5dd]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d={path} />
        </svg>
      </span>
    );

  const tiles: [string, string][] = [
    [String(totals.present), "Present"],
    [String(totals.missedCheckout), "Missed out"],
    [String(totals.absent), "Absent"],
    [`${Math.floor(totals.workedMinutes / 60)}h`, "Worked"],
  ];

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[420px] flex-col">
      <header className="flex flex-col gap-3.5 px-6 pt-12">
        <h1 className="text-2xl leading-[30px] font-bold">My history</h1>
        <div className="flex items-center justify-between">
          {arrow(prev, "Previous month", "M15 18l-6-6 6-6")}
          <span className="text-base font-semibold">{monthLabel(month)}</span>
          {arrow(next, "Next month", "M9 18l6-6-6-6")}
        </div>
      </header>

      <main className="flex flex-col gap-3 px-6 pt-1 pb-4">
        <div className="grid grid-cols-4 gap-2">
          {tiles.map(([value, label]) => (
            <div key={label} className="rounded-xl border border-line bg-white p-2.5">
              <div className="text-xl font-bold">{value}</div>
              <div className="text-xs text-muted">{label}</div>
            </div>
          ))}
        </div>

        {days.length === 0 ? (
          <p className="rounded-[14px] border border-line bg-white p-5 text-sm text-muted">No days to show for this month.</p>
        ) : (
          <ul className="rounded-[14px] border border-line bg-white px-4">
            {days.map((d, i) => {
              const inT = time(d.checkInAt);
              const outT = time(d.checkOutAt);
              const times = inT ? `${inT} – ${outT ?? "—"}` : "—";
              const sub =
                d.status === "missed_checkout"
                  ? "Hours pending correction"
                  : d.status === "checked_in"
                    ? "In progress"
                    : d.workedMinutes !== null
                      ? formatWorked(d.workedMinutes)
                      : "—";
              return (
                <li key={d.date} className={`flex items-center gap-3 py-2.5 ${i < days.length - 1 ? "border-b border-[#f2f4f7]" : ""}`}>
                  <div className="w-10 flex-none">
                    <div className="text-base leading-5 font-bold">{Number(d.date.slice(8))}</div>
                    <div className="text-xs text-muted">{WEEKDAY[d.weekday]}</div>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium">{times}</div>
                    <div className="text-xs text-muted">{sub}</div>
                  </div>
                  <span className={`rounded-full px-2 py-[3px] text-xs font-semibold whitespace-nowrap ${CHIP[d.status]}`}>
                    {STATUS_LABEL[d.status]}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </main>
      <TabBar active="history" />
    </div>
  );
}

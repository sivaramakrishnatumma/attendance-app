import Link from "next/link";
import type { ReactNode } from "react";
import { TabBar } from "@/components/employee/tab-bar";
import { ClockIcon } from "@/components/ui";

// Grey placeholder shapes shown while a page loads. They copy each page's layout so nothing
// jumps when the real content arrives. The pulse is skipped for people who turn off motion.

/** One grey placeholder block. Size it with Tailwind classes. */
export function Bone({ className = "" }: { className?: string }) {
  return <div aria-hidden="true" className={`rounded-md bg-[#eaecf0] motion-safe:animate-pulse ${className}`} />;
}

function Busy({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <div aria-busy="true" className={className}>
      <span className="sr-only">Loading…</span>
      {children}
    </div>
  );
}

function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-[14px] border border-line bg-white ${className}`}>{children}</div>;
}

/* ---------------------------------------------------------------- employee app */

/** The phone card and check-in button area of the Today screen. */
export function AttendanceCardSkeleton() {
  return (
    <>
      <Card className="flex items-center gap-3 p-4">
        <Bone className="h-10 w-10 flex-none rounded-xl" />
        <div className="flex flex-1 flex-col gap-2">
          <Bone className="h-3.5 w-2/5" />
          <Bone className="h-3 w-3/5" />
        </div>
      </Card>
      <Card className="flex flex-col gap-3 p-5">
        <Bone className="h-3.5 w-1/3" />
        <Bone className="h-7 w-1/2" />
        <Bone className="h-3 w-4/5" />
      </Card>
      <Bone className="h-[52px] w-full rounded-xl" />
    </>
  );
}

export function TodaySkeleton() {
  return (
    <Busy className="mx-auto flex min-h-dvh w-full max-w-[420px] flex-col">
      <header className="flex items-start justify-between px-6 pt-12">
        <div className="flex flex-col gap-2">
          <Bone className="h-3.5 w-32" />
          <Bone className="h-7 w-44" />
          <Bone className="h-3.5 w-40" />
        </div>
        <Bone className="h-9 w-20 rounded-lg" />
      </header>
      <main className="flex flex-col gap-4 p-6">
        <AttendanceCardSkeleton />
      </main>
      <TabBar active="today" />
    </Busy>
  );
}

export function HistorySkeleton() {
  return (
    <Busy className="mx-auto flex min-h-dvh w-full max-w-[420px] flex-col">
      <header className="flex flex-col gap-4 px-6 pt-12 pb-3">
        <Bone className="h-7 w-36" />
        <div className="flex items-center justify-between">
          <Bone className="h-9 w-9 rounded-lg" />
          <Bone className="h-5 w-32" />
          <Bone className="h-9 w-9 rounded-lg" />
        </div>
      </header>
      <main className="flex flex-col gap-3 px-6 pt-1 pb-4">
        <div className="grid grid-cols-4 gap-2">
          {Array.from({ length: 4 }, (_, i) => (
            <Card key={i} className="flex flex-col gap-2 rounded-xl p-2.5">
              <Bone className="h-5 w-8" />
              <Bone className="h-3 w-12" />
            </Card>
          ))}
        </div>
        <Card className="px-4">
          {Array.from({ length: 7 }, (_, i) => (
            <div key={i} className={`flex items-center gap-3 py-3 ${i < 6 ? "border-b border-[#f2f4f7]" : ""}`}>
              <div className="flex w-10 flex-none flex-col gap-1.5">
                <Bone className="h-4 w-6" />
                <Bone className="h-3 w-8" />
              </div>
              <div className="flex flex-1 flex-col gap-1.5">
                <Bone className="h-3.5 w-28" />
                <Bone className="h-3 w-16" />
              </div>
              <Bone className="h-5 w-16 rounded-full" />
            </div>
          ))}
        </Card>
      </main>
      <TabBar active="history" />
    </Busy>
  );
}

/** Title, a couple of fields and a button: set password and phone registration. */
export function EmployeeFormSkeleton() {
  return (
    <Busy className="mx-auto flex min-h-dvh w-full max-w-[420px] flex-col gap-4 px-6 pt-12 pb-7">
      <div className="flex flex-col gap-2.5">
        <Bone className="h-7 w-52" />
        <Bone className="h-3.5 w-full" />
        <Bone className="h-3.5 w-3/4" />
      </div>
      <FieldBones count={2} />
      <Bone className="mt-2 h-[52px] w-full rounded-xl" />
    </Busy>
  );
}

/** Body of an employee screen while the phone's key is being checked. */
export function PhoneCheckSkeleton() {
  return (
    <div aria-busy="true" className="flex flex-col gap-4">
      <span className="sr-only">Checking this phone…</span>
      <AttendanceCardSkeleton />
    </div>
  );
}

function FieldBones({ count }: { count: number }) {
  return (
    <div className="flex flex-col gap-4">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="flex flex-col gap-2">
          <Bone className="h-3.5 w-24" />
          <Bone className="h-12 w-full rounded-xl" />
        </div>
      ))}
    </div>
  );
}

/* ---------------------------------------------------------------- admin portal */

const NAV = [
  { href: "/admin", label: "Today" },
  { href: "/admin/attendance", label: "Attendance" },
  { href: "/admin/employees", label: "Employees" },
  { href: "/admin/devices", label: "Devices" },
  { href: "/admin/settings", label: "Office settings" },
] as const;

type AdminSection = (typeof NAV)[number]["href"];

/** Same frame as AdminShell, without the database lookups, so the menu works while loading. */
function AdminFrame({ active, children }: { active: AdminSection; children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-wrap items-stretch">
      <nav aria-label="Admin" className="flex max-w-full flex-[1_1_220px] flex-col gap-1 border-r border-line bg-white px-4 py-6">
        <div className="flex items-center gap-2.5 px-2 pb-5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand">
            <ClockIcon className="h-[18px] w-[18px] text-white" />
          </div>
          <span className="text-[15px] font-semibold">Attendance Admin</span>
        </div>
        {NAV.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            aria-current={item.href === active ? "page" : undefined}
            className={`rounded-lg px-3 py-2.5 text-sm ${item.href === active ? "bg-brand-soft font-semibold text-brand" : "font-medium text-[#344054] hover:bg-page"}`}
          >
            {item.label}
          </Link>
        ))}
        <div className="mt-auto pt-4">
          <Bone className="h-9 w-24 rounded-lg" />
        </div>
      </nav>
      <Busy className="flex min-w-0 flex-[999_1_560px] flex-col gap-5 px-8 pt-7 pb-10">{children}</Busy>
    </div>
  );
}

function AdminHeading({ withAction = false }: { withAction?: boolean }) {
  return (
    <div className="flex items-end justify-between gap-4">
      <div className="flex flex-col gap-2">
        <Bone className="h-3.5 w-28" />
        <Bone className="h-8 w-48" />
      </div>
      {withAction ? <Bone className="h-10 w-36 rounded-lg" /> : null}
    </div>
  );
}

function TableBones({ rows = 6, columns = 5 }: { rows?: number; columns?: number }) {
  return (
    <Card className="overflow-hidden">
      <div className="flex gap-6 border-b border-line bg-page px-4 py-3">
        {Array.from({ length: columns }, (_, c) => (
          <Bone key={c} className={`h-3 ${c === 0 ? "w-32" : "w-20"}`} />
        ))}
      </div>
      {Array.from({ length: rows }, (_, r) => (
        <div key={r} className={`flex items-center gap-6 px-4 py-3.5 ${r < rows - 1 ? "border-b border-[#f2f4f7]" : ""}`}>
          {Array.from({ length: columns }, (_, c) => (
            <Bone key={c} className={`h-3.5 ${c === 0 ? "w-32" : c === columns - 1 ? "w-16 rounded-full" : "w-20"}`} />
          ))}
        </div>
      ))}
    </Card>
  );
}

function StatTiles({ count = 4 }: { count?: number }) {
  return (
    <div className="grid grid-cols-[repeat(auto-fit,minmax(150px,1fr))] gap-3">
      {Array.from({ length: count }, (_, i) => (
        <Card key={i} className="flex flex-col gap-2.5 rounded-xl p-4">
          <Bone className="h-3 w-20" />
          <Bone className="h-7 w-12" />
        </Card>
      ))}
    </div>
  );
}

/** Admin Today: summary tiles and today's list. */
export function AdminDashboardSkeleton() {
  return (
    <AdminFrame active="/admin">
      <AdminHeading />
      <StatTiles />
      <TableBones rows={6} columns={5} />
    </AdminFrame>
  );
}

/** Admin pages that are mostly a filter bar and a table. */
export function AdminTableSkeleton({ active, withAction = false }: { active: AdminSection; withAction?: boolean }) {
  return (
    <AdminFrame active={active}>
      <AdminHeading withAction={withAction} />
      <div className="flex flex-wrap gap-3">
        <Bone className="h-10 w-40 rounded-lg" />
        <Bone className="h-10 w-40 rounded-lg" />
        <Bone className="h-10 w-28 rounded-lg" />
      </div>
      <TableBones rows={8} columns={active === "/admin/attendance" ? 6 : 5} />
    </AdminFrame>
  );
}

/** Admin pages built around a form: add employee, office settings, employee details. */
export function AdminFormSkeleton({ active }: { active: AdminSection }) {
  return (
    <AdminFrame active={active}>
      <AdminHeading />
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(380px,100%),1fr))] items-start gap-4">
        <Card className="flex flex-col gap-4 p-5">
          <FieldBones count={3} />
          <Bone className="mt-1 h-11 w-32 rounded-lg" />
        </Card>
        <Card className="flex flex-col gap-3 p-5">
          <Bone className="h-4 w-32" />
          <Bone className="h-3.5 w-full" />
          <Bone className="h-3.5 w-5/6" />
          <Bone className="h-3.5 w-2/3" />
        </Card>
      </div>
    </AdminFrame>
  );
}

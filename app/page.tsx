import { Suspense } from "react";
import { AttendancePanel } from "@/components/employee/attendance-panel";
import { OfflineBanner } from "@/components/employee/offline-banner";
import { TabBar } from "@/components/employee/tab-bar";
import { TodayDevice } from "@/components/employee/today-device";
import { SignOutButton } from "@/components/forms/sign-out-button";
import { TodaySkeleton } from "@/components/skeletons";
import { getToday } from "@/lib/attendance/server";
import { requireEmployeePage } from "@/lib/auth/guards";
import { getOfficeSettings, isOfficeLocationSet } from "@/lib/settings";

// Today screen: who is signed in, this phone's state, and check-in / check-out.
export default function TodayPage() {
  return (
    <Suspense fallback={<TodaySkeleton />}>
      <Today />
    </Suspense>
  );
}

async function Today() {
  const employee = await requireEmployeePage();
  const settings = await getOfficeSettings();
  const now = new Date();
  const today = await getToday(employee.id, settings, now);
  const dateLabel = now.toLocaleDateString("en-IN", {
    timeZone: settings.timezone,
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[420px] flex-col">
      <header className="flex items-start justify-between px-6 pt-12">
        <div>
          <div className="text-sm text-muted">{dateLabel}</div>
          <h1 className="mt-1 mb-0.5 text-2xl leading-[30px] font-bold">Hello, {employee.name.split(" ")[0]}</h1>
          <div className="text-sm text-muted">{employee.email}</div>
        </div>
        <SignOutButton who="employee" />
      </header>
      <main className="flex flex-col gap-4 p-6">
        <OfflineBanner />
        <TodayDevice>
          <AttendancePanel
            today={{
              isWorkingDay: today.isWorkingDay,
              officeSet: isOfficeLocationSet(settings),
              checkInAt: today.checkInAt,
              checkOutAt: today.checkOutAt,
              workedMinutes: today.workedMinutes,
              timezone: settings.timezone,
              radiusM: settings.radiusM,
            }}
          />
        </TodayDevice>
      </main>
      <TabBar active="today" />
    </div>
  );
}

import { Suspense } from "react";
import { TodayDevice } from "@/components/employee/today-device";
import { SignOutButton } from "@/components/forms/sign-out-button";
import { LoadingScreen } from "@/components/ui";
import { requireEmployeePage } from "@/lib/auth/guards";

// Today screen. Module 3 adds the phone check; check-in and check-out arrive in modules 4–5.
export default function TodayPage() {
  return (
    <Suspense fallback={<LoadingScreen />}>
      <Today />
    </Suspense>
  );
}

async function Today() {
  const employee = await requireEmployeePage();
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[420px] flex-col">
      <header className="flex items-start justify-between px-6 pt-12">
        <div>
          <h1 className="mt-1 mb-0.5 text-2xl leading-[30px] font-bold">Hello, {employee.name.split(" ")[0]}</h1>
          <div className="text-sm text-muted">{employee.email}</div>
        </div>
        <SignOutButton who="employee" />
      </header>
      <div className="flex flex-col gap-4 p-6">
        <TodayDevice />
        <section className="rounded-2xl border border-line bg-white p-5 text-[15px] leading-[22px] text-muted">
          Check-in and check-out will appear here in the next module.
        </section>
      </div>
    </main>
  );
}

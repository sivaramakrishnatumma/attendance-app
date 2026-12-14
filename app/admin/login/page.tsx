import type { Metadata } from "next";
import Link from "next/link";
import { AdminLoginForm } from "@/components/forms/admin-login-form";
import { ClockIcon } from "@/components/ui";

export const metadata: Metadata = { title: "Admin sign in" };

export default function AdminLoginPage() {
  return (
    <main className="flex min-h-dvh items-center justify-center px-4 py-10">
      <div className="flex w-full max-w-[400px] flex-col gap-5 rounded-2xl border border-line bg-white p-8">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-[9px] bg-brand">
            <ClockIcon className="h-5 w-5 text-white" />
          </div>
          <span className="text-[15px] font-semibold">Attendance Admin</span>
        </div>
        <div>
          <h1 className="mb-1.5 text-2xl font-bold">Admin sign in</h1>
          <p className="text-sm leading-[21px] text-muted">
            For administrators only. Employees sign in on the phone app.
          </p>
        </div>
        <AdminLoginForm />
        <p className="text-[13px] leading-[19px] text-muted">After 5 wrong attempts, sign-in is paused for 15 minutes.</p>
        <Link href="/login" className="text-sm font-semibold text-brand underline-offset-2 hover:underline">
          ← Employee sign in
        </Link>
      </div>
    </main>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { EmployeeLoginForm } from "@/components/forms/employee-login-form";
import { Logo } from "@/components/ui";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[420px] flex-col px-6 pb-7 pt-16">
      <Logo />
      <h1 className="mt-12 mb-2 text-[28px] leading-[34px] font-bold">Sign in</h1>
      <p className="text-[15px] leading-[22px] text-muted">
        Use your work email and the password your administrator gave you.
      </p>
      <EmployeeLoginForm />
      <p className="mt-5 text-center text-sm text-muted">Forgot your password? Ask your administrator to reset it.</p>
      <p className="mt-3 text-center text-sm text-muted">
        Administrator?{" "}
        <Link href="/admin/login" className="font-semibold text-brand underline-offset-2 hover:underline">
          Admin sign in
        </Link>
      </p>
      <div className="mt-auto flex items-start gap-2.5 rounded-xl border border-line bg-white p-3.5 pt-3.5">
        <svg className="mt-px h-[18px] w-[18px] flex-none text-muted" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z" />
          <circle cx="12" cy="10" r="2.5" />
        </svg>
        <p className="text-[13px] leading-[19px] text-muted">
          Your location is read only when you tap Check in or Check out. It is never tracked in the background.
        </p>
      </div>
    </main>
  );
}

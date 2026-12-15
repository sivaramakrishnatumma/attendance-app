import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { SetPasswordForm } from "@/components/forms/set-password-form";
import { EmployeeFormSkeleton } from "@/components/skeletons";
import { requireEmployeePage } from "@/lib/auth/guards";

export const metadata: Metadata = { title: "Set a new password" };

export default function SetPasswordPage() {
  return (
    <Suspense fallback={<EmployeeFormSkeleton />}>
      <SetPassword />
    </Suspense>
  );
}

async function SetPassword() {
  const employee = await requireEmployeePage({ allowTemporaryPassword: true });
  if (!employee.mustChangePassword) redirect("/");
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[420px] flex-col px-6 pb-7 pt-16">
      <h1 className="mb-2 text-2xl leading-[30px] font-bold">Set a new password</h1>
      <p className="text-[15px] leading-[22px] text-muted">
        You signed in with a temporary password. Choose your own before you continue.
      </p>
      <SetPasswordForm />
    </main>
  );
}

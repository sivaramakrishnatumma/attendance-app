import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { EmployeeForm } from "@/components/admin/employee-form";
import { AdminShell } from "@/components/admin-shell";
import { AdminFormSkeleton } from "@/components/skeletons";
import { requireAdminPage } from "@/lib/auth/guards";
import { generateTemporaryPassword } from "@/lib/validation";

export const metadata: Metadata = { title: "Add employee" };

export default function NewEmployeePage() {
  return (
    <Suspense fallback={<AdminFormSkeleton active="/admin/employees" />}>
      <NewEmployee />
    </Suspense>
  );
}

async function NewEmployee() {
  await requireAdminPage();
  return (
    <AdminShell active="/admin/employees">
      <div>
        <Link href="/admin/employees" className="text-[13px] font-medium">
          ← Employees
        </Link>
        <h1 className="mt-1.5 text-[26px] font-bold">Add employee</h1>
      </div>
      <EmployeeForm mode="create" initialPassword={generateTemporaryPassword()} />
    </AdminShell>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AttendanceSection } from "@/components/admin/employee-attendance";
import { EmployeeStatusButton, ResetPasswordPanel } from "@/components/admin/employee-actions";
import { EmployeeForm } from "@/components/admin/employee-form";
import { AdminShell } from "@/components/admin-shell";
import { AdminFormSkeleton } from "@/components/skeletons";
import { requireAdminPage } from "@/lib/auth/guards";
import { getEmployee } from "@/lib/employees";
import { generateTemporaryPassword } from "@/lib/validation";

export const metadata: Metadata = { title: "Employee" };

export default function EmployeePage(props: PageProps<"/admin/employees/[id]">) {
  return (
    <Suspense fallback={<AdminFormSkeleton active="/admin/employees" />}>
      <Employee {...props} />
    </Suspense>
  );
}

async function Employee({ params, searchParams }: PageProps<"/admin/employees/[id]">) {
  await requireAdminPage();
  const { id } = await params;
  const query = await searchParams;
  const employee = await getEmployee(id);
  if (!employee) notFound();

  return (
    <AdminShell active="/admin/employees">
      <div>
        <Link href="/admin/employees" className="text-[13px] font-medium">
          ← Employees
        </Link>
        <h1 className="mt-1.5 text-[26px] font-bold">{employee.name}</h1>
        <p className="mt-0.5 text-sm text-muted">
          {employee.email} ·{" "}
          {employee.isActive ? (
            <span className="font-semibold text-good">Active</span>
          ) : (
            <span className="font-semibold text-danger">Inactive</span>
          )}
          {employee.mustChangePassword ? " · Has not set their own password yet" : null}
        </p>
      </div>

      <AttendanceSection
        employee={{ id: employee.id, name: employee.name, createdAt: employee.createdAt }}
        month={typeof query.month === "string" ? query.month : undefined}
        correct={typeof query.correct === "string" ? query.correct : undefined}
      />

      <h2 className="mt-2 text-lg font-semibold">Details</h2>
      <EmployeeForm
        mode="edit"
        employeeId={employee.id}
        initial={{
          name: employee.name,
          email: employee.email,
          mobile: employee.mobile,
        }}
      />

      <section className="flex max-w-[640px] flex-col gap-4 rounded-[14px] border border-line bg-white p-6">
        <h2 className="text-base font-semibold">Account</h2>
        <div className="flex flex-col gap-1.5">
          <ResetPasswordPanel employeeId={employee.id} initialPassword={generateTemporaryPassword()} />
          <p className="text-[13px] text-muted">Signs the employee out and gives them a new temporary password.</p>
        </div>
        <div className="flex flex-col gap-1.5 border-t border-[#f2f4f7] pt-4">
          <div className="self-start">
            <EmployeeStatusButton employeeId={employee.id} name={employee.name} active={employee.isActive} size="large" />
          </div>
          <p className="text-[13px] text-muted">
            {employee.isActive
              ? "Deactivating signs them out at once and stops check-ins. Their history is kept."
              : "Activating lets them sign in again with their current password."}
          </p>
        </div>
      </section>
    </AdminShell>
  );
}

import type { Metadata } from "next";
import { Suspense } from "react";
import { RegisterDevice } from "@/components/employee/register-device";
import { EmployeeFormSkeleton } from "@/components/skeletons";
import { requireEmployeePage } from "@/lib/auth/guards";

export const metadata: Metadata = { title: "Register this phone" };

export default function RegisterDevicePage() {
  return (
    <Suspense fallback={<EmployeeFormSkeleton />}>
      <Register />
    </Suspense>
  );
}

async function Register() {
  const employee = await requireEmployeePage();
  return <RegisterDevice employeeId={employee.id} />;
}

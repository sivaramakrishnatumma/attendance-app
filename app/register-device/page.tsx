import type { Metadata } from "next";
import { Suspense } from "react";
import { RegisterDevice } from "@/components/employee/register-device";
import { LoadingScreen } from "@/components/ui";
import { requireEmployeePage } from "@/lib/auth/guards";

export const metadata: Metadata = { title: "Register this phone" };

export default function RegisterDevicePage() {
  return (
    <Suspense fallback={<LoadingScreen />}>
      <Register />
    </Suspense>
  );
}

async function Register() {
  const employee = await requireEmployeePage();
  return <RegisterDevice employeeId={employee.id} />;
}

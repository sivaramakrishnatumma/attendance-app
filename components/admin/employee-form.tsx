"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Alert } from "@/components/ui";
import { sendJson } from "@/lib/client/api";
import { employeeFields, newEmployee, type EmployeeFields } from "@/lib/validation";
import { AdminField, TemporaryPasswordField } from "./fields";

type Props =
  | { mode: "create"; initialPassword: string; initial?: undefined; employeeId?: undefined }
  | { mode: "edit"; initial: EmployeeFields; employeeId: string; initialPassword?: undefined };

export function EmployeeForm({ mode, initial, employeeId, initialPassword }: Props) {
  const router = useRouter();
  const [values, setValues] = useState<EmployeeFields>(
    initial ?? { employeeCode: "", name: "", email: "", mobile: "" },
  );
  const [password, setPassword] = useState(initialPassword ?? "");
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<string, string>>>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const set = (key: keyof EmployeeFields) => (e: { target: { value: string } }) =>
    setValues((v) => ({ ...v, [key]: e.target.value }));

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    const body = mode === "create" ? { ...values, temporaryPassword: password } : values;
    const check = (mode === "create" ? newEmployee : employeeFields).safeParse(body);
    if (!check.success) {
      setFieldErrors(Object.fromEntries(check.error.issues.map((i) => [String(i.path[0]), i.message])));
      return;
    }
    setFieldErrors({});
    setBusy(true);
    const result =
      mode === "create"
        ? await sendJson<{ id: string }>("POST", "/api/admin/employees", check.data)
        : await sendJson<{ id: string }>("PATCH", `/api/admin/employees/${employeeId}`, check.data);
    if (result.ok) {
      router.push(mode === "create" ? "/admin/employees" : `/admin/employees/${employeeId}`);
      router.refresh();
      return;
    }
    setBusy(false);
    setError(result.message);
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex max-w-[640px] flex-col gap-4 rounded-[14px] border border-line bg-white p-6">
      {error ? <Alert>{error}</Alert> : null}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <AdminField label="Full name" id="name" value={values.name} onChange={set("name")} error={fieldErrors.name} autoComplete="off" />
        <AdminField
          label="Employee ID"
          id="employeeCode"
          value={values.employeeCode}
          onChange={set("employeeCode")}
          error={fieldErrors.employeeCode}
          autoComplete="off"
        />
        <AdminField label="Email" id="email" type="email" value={values.email} onChange={set("email")} error={fieldErrors.email} autoComplete="off" />
        <AdminField
          label="Mobile number"
          id="mobile"
          type="tel"
          value={values.mobile}
          onChange={set("mobile")}
          error={fieldErrors.mobile}
          placeholder="+91 98765 43210"
          autoComplete="off"
        />
      </div>

      {mode === "create" ? (
        <div className="border-t border-[#f2f4f7] pt-4">
          <TemporaryPasswordField value={password} onChange={setPassword} error={fieldErrors.temporaryPassword} />
        </div>
      ) : null}

      <div className="flex justify-end gap-2.5 border-t border-[#f2f4f7] pt-4">
        <Link
          href={mode === "create" ? "/admin/employees" : `/admin/employees/${employeeId}`}
          className="flex h-11 items-center rounded-[10px] border border-field px-[18px] text-[15px] font-medium text-[#344054]"
        >
          Cancel
        </Link>
        <button
          type="submit"
          disabled={busy}
          className="h-11 rounded-[10px] bg-brand px-5 text-[15px] font-semibold text-white hover:bg-brand-dark disabled:opacity-60"
        >
          {busy ? "Saving…" : mode === "create" ? "Add employee" : "Save changes"}
        </button>
      </div>
    </form>
  );
}

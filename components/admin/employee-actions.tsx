"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Alert } from "@/components/ui";
import { postJson } from "@/lib/client/api";
import { temporaryPassword as temporaryPasswordRule } from "@/lib/validation";
import { TemporaryPasswordField } from "./fields";

/** Deactivate / Activate button used in the list and on the employee page. */
export function EmployeeStatusButton({
  employeeId,
  name,
  active,
  size = "small",
}: {
  employeeId: string;
  name: string;
  active: boolean;
  size?: "small" | "large";
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function toggle() {
    if (active && !window.confirm(`Deactivate ${name}? They will be signed out and can't check in until reactivated.`)) {
      return;
    }
    setBusy(true);
    const result = await postJson(`/api/admin/employees/${employeeId}/status`, { active: !active });
    setBusy(false);
    if (!result.ok) {
      window.alert(result.message);
      return;
    }
    router.refresh();
  }

  const sizing = size === "small" ? "h-[30px] px-2.5 text-[13px]" : "h-10 px-3.5 text-sm";
  const tone = active ? "border-[#fecdca] text-danger" : "border-field text-brand";
  return (
    <button
      type="button"
      onClick={toggle}
      disabled={busy}
      className={`rounded-lg border bg-white font-medium disabled:opacity-60 ${sizing} ${tone}`}
    >
      {busy ? "…" : active ? "Deactivate" : "Activate"}
    </button>
  );
}

/** Reset to a new temporary password. Shows the password once so the admin can pass it on. */
export function ResetPasswordPanel({ employeeId, initialPassword }: { employeeId: string; initialPassword: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState(initialPassword);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  async function reset() {
    const check = temporaryPasswordRule.safeParse(password);
    if (!check.success) {
      setError(check.error.issues[0]?.message ?? "Invalid password.");
      return;
    }
    setBusy(true);
    setError(null);
    const result = await postJson(`/api/admin/employees/${employeeId}/password`, { temporaryPassword: password });
    setBusy(false);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setDone(true);
    router.refresh();
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="h-10 self-start rounded-lg border border-field bg-white px-3.5 text-sm font-medium text-[#344054] hover:bg-page"
      >
        Reset password
      </button>
    );
  }

  if (done) {
    return (
      <div role="status" className="rounded-xl border border-line bg-brand-soft p-4 text-sm text-ink">
        Password reset. Give <span className="font-mono font-semibold">{password}</span> to the employee. They were
        signed out and must choose a new password at their next sign-in.
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-line p-4">
      {error ? <Alert>{error}</Alert> : null}
      <TemporaryPasswordField label="New temporary password" value={password} onChange={setPassword} />
      <div className="flex gap-2">
        <button
          type="button"
          onClick={reset}
          disabled={busy}
          className="h-10 rounded-lg bg-brand px-4 text-sm font-semibold text-white disabled:opacity-60"
        >
          {busy ? "Resetting…" : "Reset and sign them out"}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="h-10 rounded-lg px-3 text-sm font-medium text-muted">
          Cancel
        </button>
      </div>
    </div>
  );
}

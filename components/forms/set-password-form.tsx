"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Alert, Field, PrimaryButton } from "@/components/ui";
import { postJson } from "@/lib/client/api";

const MIN = 10;

export function SetPasswordForm() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [touchedConfirm, setTouchedConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const longEnough = password.length >= MIN;
  const mismatch = touchedConfirm && confirm.length > 0 && confirm !== password;

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setTouchedConfirm(true);
    if (!longEnough || confirm !== password) return;
    setBusy(true);
    setError(null);
    const result = await postJson<{ next: string }>("/api/auth/password", { newPassword: password });
    if (result.ok) {
      router.replace(result.next);
      router.refresh();
      return;
    }
    setBusy(false);
    if (result.code === "signed_out") router.replace("/login");
    setError(result.message);
  }

  return (
    <form onSubmit={onSubmit} className="mt-7 flex flex-1 flex-col" noValidate>
      <div className="flex flex-col gap-4">
        {error ? <Alert>{error}</Alert> : null}
        <div className="flex flex-col gap-1.5">
          <Field
            label="New password"
            id="newPassword"
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          <ul className="mt-1 flex flex-col gap-1 text-[13px]">
            <li className={longEnough ? "text-good" : "text-muted"}>
              {longEnough ? "✓" : "•"} At least {MIN} characters
            </li>
            <li className="text-muted">• Not the same as your temporary password</li>
          </ul>
        </div>
        <Field
          label="Confirm new password"
          id="confirmPassword"
          type="password"
          autoComplete="new-password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          onBlur={() => setTouchedConfirm(true)}
          error={mismatch ? "Passwords don't match." : null}
          required
        />
      </div>
      <PrimaryButton type="submit" busy={busy} className="mt-auto w-full">
        Save and continue
      </PrimaryButton>
    </form>
  );
}

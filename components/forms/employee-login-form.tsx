"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Alert, Field, PrimaryButton } from "@/components/ui";
import { postJson } from "@/lib/client/api";

export function EmployeeLoginForm() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError(null);
    const result = await postJson<{ next: string }>("/api/auth/login", {
      email: String(form.get("email") ?? ""),
      password: String(form.get("password") ?? ""),
    });
    if (result.ok) {
      router.replace(result.next);
      router.refresh();
      return;
    }
    setBusy(false);
    setError(result.message);
  }

  return (
    <form onSubmit={onSubmit} className="mt-8 flex flex-col gap-4" noValidate>
      {error ? <Alert>{error}</Alert> : null}
      <Field label="Email" id="email" name="email" type="email" inputMode="email" autoComplete="username" autoCapitalize="none" spellCheck={false} required />
      <Field label="Password" id="password" name="password" type="password" autoComplete="current-password" required />
      <PrimaryButton type="submit" busy={busy} className="mt-2">
        Sign in
      </PrimaryButton>
    </form>
  );
}

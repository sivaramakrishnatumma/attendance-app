"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Alert, Field } from "@/components/ui";
import { postJson } from "@/lib/client/api";

export function AdminLoginForm() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError(null);
    const result = await postJson<{ next: string }>("/api/admin/auth/login", {
      username: String(form.get("username") ?? ""),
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
    <form onSubmit={onSubmit} className="flex flex-col gap-3.5" noValidate>
      {error ? <Alert>{error}</Alert> : null}
      <Field label="Username" id="username" name="username" autoComplete="username" required />
      <Field label="Password" id="password" name="password" type="password" autoComplete="current-password" required />
      <button
        type="submit"
        disabled={busy}
        className="mt-1 h-[46px] rounded-[10px] bg-brand text-[15px] font-semibold text-white hover:bg-brand-dark disabled:opacity-60"
      >
        {busy ? "Please wait…" : "Sign in"}
      </button>
    </form>
  );
}

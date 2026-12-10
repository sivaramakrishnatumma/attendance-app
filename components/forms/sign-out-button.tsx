"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { postJson } from "@/lib/client/api";

/** Icon button (employee header), plain text link (employee screens) or admin sidebar item. */
export function SignOutButton({ who, variant }: { who: "employee" | "admin"; variant?: "icon" | "text" }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const url = who === "admin" ? "/api/admin/auth/logout" : "/api/auth/logout";

  async function signOut() {
    setBusy(true);
    const result = await postJson<{ next: string }>(url);
    router.replace(result.ok ? result.next : who === "admin" ? "/admin/login" : "/login");
    router.refresh();
  }

  if (who === "admin") {
    return (
      <button
        type="button"
        onClick={signOut}
        disabled={busy}
        className="rounded-lg px-3 py-2.5 text-left text-sm font-medium text-muted hover:bg-page"
      >
        Sign out
      </button>
    );
  }
  if (variant === "text") {
    return (
      <button type="button" onClick={signOut} disabled={busy} className="p-2.5 text-sm font-medium text-brand">
        Sign out
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={signOut}
      disabled={busy}
      aria-label="Sign out"
      className="flex h-11 w-11 items-center justify-center rounded-xl border border-line bg-white"
    >
      <svg className="h-5 w-5 text-[#344054]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />
      </svg>
    </button>
  );
}

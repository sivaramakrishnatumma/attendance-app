"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { postJson } from "@/lib/client/api";

type Action = "approve" | "reject" | "revoke" | "block";

const CONFIRM: Partial<Record<Action, (who: string) => string>> = {
  revoke: (who) => `Revoke ${who}'s phone? It stops working at once; they can register a new one.`,
  block: (who) => `Block ${who}'s phone? It stops working at once. Use this when a phone may be misused.`,
};

const STYLE: Record<Action, string> = {
  approve: "border-0 bg-brand text-white",
  reject: "border border-field bg-white text-danger",
  revoke: "border border-field bg-white text-[#344054]",
  block: "border border-[#fecdca] bg-white text-danger",
};

export function DeviceActionButton({
  deviceId,
  action,
  employeeName,
  label,
  size = "small",
}: {
  deviceId: string;
  action: Action;
  employeeName: string;
  label: string;
  size?: "small" | "large";
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function run() {
    const question = CONFIRM[action]?.(employeeName);
    if (question && !window.confirm(question)) return;
    setBusy(true);
    const result = await postJson(`/api/admin/devices/${deviceId}`, { action });
    setBusy(false);
    if (!result.ok) window.alert(result.message);
    router.refresh();
  }

  const sizing = size === "large" ? "h-10 px-[18px] text-sm font-semibold" : "h-8 px-3 text-[13px] font-medium";
  return (
    <button type="button" onClick={run} disabled={busy} className={`rounded-lg disabled:opacity-60 ${sizing} ${STYLE[action]}`}>
      {busy ? "…" : label}
    </button>
  );
}

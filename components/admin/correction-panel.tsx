"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Alert } from "@/components/ui";
import { correctionInput } from "@/lib/attendance/correction";
import { postJson } from "@/lib/client/api";

export function CorrectionPanel({
  employeeId,
  date,
  dateLabel,
  original,
  initial,
  closeHref,
}: {
  employeeId: string;
  date: string;
  dateLabel: string;
  original: string;
  initial: { status: "present" | "absent"; checkIn: string; checkOut: string };
  closeHref: string;
}) {
  const router = useRouter();
  const [status, setStatus] = useState(initial.status);
  const [checkIn, setCheckIn] = useState(initial.checkIn);
  const [checkOut, setCheckOut] = useState(initial.checkOut);
  const [reason, setReason] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setMessage(null);
    const body = {
      employeeId,
      date,
      status,
      checkIn: status === "present" && checkIn ? checkIn : null,
      checkOut: status === "present" && checkOut ? checkOut : null,
      reason,
    };
    const check = correctionInput.safeParse(body);
    if (!check.success) {
      setErrors(Object.fromEntries(check.error.issues.map((i) => [String(i.path[0]), i.message])));
      return;
    }
    setErrors({});
    setBusy(true);
    const result = await postJson("/api/admin/attendance/correct", check.data);
    setBusy(false);
    if (!result.ok) {
      setMessage(result.message);
      return;
    }
    router.replace(closeHref);
    router.refresh();
  }

  const input = (error?: string) =>
    `h-10 w-full rounded-lg border bg-white px-3 text-sm ${error ? "border-danger" : "border-field"}`;

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      aria-label={`Correct ${dateLabel}`}
      className="flex flex-col gap-3.5 rounded-[14px] border-2 border-brand bg-white p-5"
    >
      <div>
        <h3 className="text-base font-semibold">Correct {dateLabel}</h3>
        <p className="mt-1 text-[13px] text-muted">Original: {original}</p>
      </div>
      {message ? <Alert>{message}</Alert> : null}
      <div className="flex flex-col gap-1.5">
        <label htmlFor="c-status" className="text-[13px] font-medium text-[#344054]">
          Status
        </label>
        <select id="c-status" value={status} onChange={(e) => setStatus(e.target.value as "present" | "absent")} className={input()}>
          <option value="present">Present</option>
          <option value="absent">Absent</option>
        </select>
      </div>
      {status === "present" ? (
        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="c-in" className="text-[13px] font-medium text-[#344054]">
              Check-in
            </label>
            <input id="c-in" type="time" value={checkIn} onChange={(e) => setCheckIn(e.target.value)} className={input(errors.checkIn)} />
            {errors.checkIn ? <span className="text-xs text-danger">{errors.checkIn}</span> : null}
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="c-out" className="text-[13px] font-medium text-[#344054]">
              Check-out
            </label>
            <input id="c-out" type="time" value={checkOut} onChange={(e) => setCheckOut(e.target.value)} className={input(errors.checkOut)} />
            {errors.checkOut ? <span className="text-xs text-danger">{errors.checkOut}</span> : null}
          </div>
        </div>
      ) : null}
      <div className="flex flex-col gap-1.5">
        <label htmlFor="c-reason" className="text-[13px] font-medium text-[#344054]">
          Reason <span className="text-danger">(required)</span>
        </label>
        <textarea
          id="c-reason"
          rows={3}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="e.g. Forgot to check out; confirmed with team lead she left at 18:35."
          className={`resize-y rounded-lg border bg-white px-3 py-2.5 text-sm leading-5 ${errors.reason ? "border-danger" : "border-field"}`}
        />
        {errors.reason ? <span className="text-xs text-danger">{errors.reason}</span> : null}
      </div>
      <div className="flex gap-2">
        <button type="submit" disabled={busy} className="h-11 flex-1 rounded-[10px] bg-brand text-[15px] font-semibold text-white disabled:opacity-60">
          {busy ? "Saving…" : "Save correction"}
        </button>
        <Link href={closeHref} className="flex h-11 items-center rounded-[10px] px-3 text-sm font-medium text-muted no-underline">
          Cancel
        </Link>
      </div>
      <p className="text-xs leading-[18px] text-muted">The original times and GPS details are kept alongside the correction.</p>
    </form>
  );
}

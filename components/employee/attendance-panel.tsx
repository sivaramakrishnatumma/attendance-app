"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { formatDistance, formatWorked, type AttendanceAction } from "@/lib/attendance/rules";
import { recordAttendance, type AttendanceOutcome, type Step } from "@/lib/client/attendance";

export type TodayView = {
  isWorkingDay: boolean;
  officeSet: boolean;
  checkInAt: string | null;
  checkOutAt: string | null;
  workedMinutes: number | null;
  timezone: string;
  radiusM: number;
};

type Phase =
  | { kind: "idle" }
  | { kind: "verifying"; action: AttendanceAction; step: Step; accuracyM?: number }
  | { kind: "rejected"; action: AttendanceAction; outcome: Extract<AttendanceOutcome, { ok: false }> };

// Rejections the server records for the administrator (as opposed to problems on the phone itself).
const SERVER_LOGGED = new Set([
  "outside_area",
  "low_accuracy",
  "stale_location",
  "weekly_off",
  "office_not_set",
  "device_not_approved",
  "bad_signature",
  "challenge_invalid",
  "already_checked_in",
  "already_checked_out",
  "not_checked_in",
]);

export function AttendancePanel({ today }: { today: TodayView }) {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });

  async function run(action: AttendanceAction) {
    setPhase({ kind: "verifying", action, step: "phone" });
    const outcome = await recordAttendance(action, (step, info) =>
      setPhase((p) => (p.kind === "verifying" ? { ...p, step, accuracyM: info?.accuracyM ?? p.accuracyM } : p)),
    );
    if (outcome.ok) {
      setPhase({ kind: "idle" });
      router.refresh();
    } else {
      setPhase({ kind: "rejected", action, outcome });
    }
  }

  if (phase.kind === "verifying") return <Verifying action={phase.action} step={phase.step} accuracyM={phase.accuracyM} />;
  if (phase.kind === "rejected") {
    return (
      <Rejected
        outcome={phase.outcome}
        logged={SERVER_LOGGED.has(phase.outcome.code)}
        onRetry={() => run(phase.action)}
        onBack={() => setPhase({ kind: "idle" })}
      />
    );
  }

  const state = !today.isWorkingDay
    ? "off"
    : today.checkOutAt
      ? "done"
      : today.checkInAt
        ? "in"
        : "none";
  const time = (iso: string | null) =>
    iso ? new Date(iso).toLocaleTimeString("en-IN", { timeZone: today.timezone, hour: "2-digit", minute: "2-digit", hour12: false }) : "—";

  return (
    <div className="flex flex-col gap-4">
      {state === "in" ? (
        <div role="status" className="flex items-start gap-2.5 rounded-xl border border-[#fedf89] bg-warn-soft p-3.5">
          <ClockIcon className="mt-px h-[18px] w-[18px] flex-none text-warn" />
          <p className="text-[13px] leading-[19px] text-[#7a2e0e]">
            <strong>Remember to check out before you leave.</strong> Check-out only works inside the office area.
          </p>
        </div>
      ) : null}

      <section className="flex flex-col gap-4 rounded-2xl border border-line bg-white p-5">
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold text-muted">Today&apos;s status</span>
          <StatusChip state={state} />
        </div>
        <div className="grid grid-cols-3 gap-2">
          <Figure label="Check-in" value={time(today.checkInAt)} />
          <Figure label="Check-out" value={time(today.checkOutAt)} />
          <Figure
            label="Worked"
            value={state === "in" ? <RunningTime since={today.checkInAt!} /> : formatWorked(today.workedMinutes)}
          />
        </div>
        <div className="border-t border-[#f2f4f7] pt-3 text-[13px] leading-[18px] text-muted">
          {state === "off"
            ? "Today is a weekly off. Check-in is closed."
            : state === "done"
              ? "You're done for today."
              : "Check in once a day on working days."}
        </div>
      </section>

      {!today.officeSet && state !== "off" ? (
        <p className="rounded-xl border border-line bg-white p-4 text-sm text-muted">
          Your administrator hasn&apos;t set the office location yet, so check-in isn&apos;t available.
        </p>
      ) : state === "none" ? (
        <BigButton tone="brand" label="Check in" hint={`Works within ${today.radiusM} m of the office`} onClick={() => run("check_in")} />
      ) : state === "in" ? (
        <BigButton tone="dark" label="Check out" hint={`Works within ${today.radiusM} m of the office`} onClick={() => run("check_out")} />
      ) : null}

      {state === "in" ? (
        <p className="text-[13px] leading-[19px] text-muted">
          Left without checking out? Your day is marked &quot;Missed check-out&quot; and your administrator can correct it.
        </p>
      ) : null}
    </div>
  );
}

function StatusChip({ state }: { state: "off" | "done" | "in" | "none" }) {
  const map = {
    none: ["Not checked in", "bg-[#f2f4f7] text-[#344054]"],
    in: ["Present · Checked in", "bg-brand-soft text-good"],
    done: ["Present · Checked out", "bg-brand-soft text-good"],
    off: ["Weekly off", "bg-[#f2f4f7] text-muted"],
  } as const;
  const [label, cls] = map[state];
  return <span className={`rounded-full px-2.5 py-1 text-[13px] font-semibold ${cls}`}>{label}</span>;
}

function Figure({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <div className="text-xs text-muted">{label}</div>
      <div className="mt-0.5 text-xl font-semibold">{value}</div>
    </div>
  );
}

/** Minutes since check-in, ticking each half-minute. Blank until mounted so server and browser agree. */
function RunningTime({ since }: { since: string }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const timer = setInterval(tick, 30_000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, []);
  if (now === null) return <>—</>;
  return <>{formatWorked(Math.max(0, Math.floor((now - Date.parse(since)) / 60_000)))}</>;
}

function BigButton({ tone, label, hint, onClick }: { tone: "brand" | "dark"; label: string; hint: string; onClick: () => void }) {
  const dark = tone === "dark";
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex h-[148px] flex-col items-center justify-center gap-2.5 rounded-[20px] text-white ${dark ? "bg-[#1d2939]" : "bg-brand hover:bg-brand-dark"}`}
    >
      {dark ? (
        <svg className="h-9 w-9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />
        </svg>
      ) : (
        <PinIcon className="h-10 w-10" />
      )}
      <span className="text-[22px] font-bold">{label}</span>
      <span className={`text-[13px] ${dark ? "text-[#d0d5dd]" : "text-[#d1fadf]"}`}>{hint}</span>
    </button>
  );
}

/** Design 4: each check as it passes. */
function Verifying({ action, step, accuracyM }: { action: AttendanceAction; step: Step; accuracyM?: number }) {
  const order: Step[] = ["phone", "location", "checks", "done"];
  const at = order.indexOf(step);
  const rows: { label: string; doneAfter: number; note?: string }[] = [
    { label: "Signed in", doneAfter: -1 },
    { label: "Phone verified", doneAfter: 0 },
    { label: "Location found", doneAfter: 1, note: accuracyM !== undefined ? `±${Math.round(accuracyM)} m` : undefined },
    { label: "Checking distance and recording server time", doneAfter: 2 },
  ];
  return (
    <section aria-live="polite" className="flex flex-col gap-5">
      <div className="flex flex-col items-center gap-3 text-center">
        <div className="flex h-20 w-20 items-center justify-center rounded-full border-[3px] border-brand bg-brand-soft">
          <PinIcon className="h-9 w-9 text-brand" />
        </div>
        <h2 className="text-2xl leading-[30px] font-bold">{action === "check_in" ? "Checking you in…" : "Checking you out…"}</h2>
        <p className="text-[15px] leading-[22px] text-muted">Keep this screen open. This usually takes a few seconds.</p>
      </div>
      <ul className="rounded-[14px] border border-line bg-white px-[18px] py-1.5">
        {rows.map((row, i) => {
          const done = at > row.doneAfter;
          const current = !done && at === row.doneAfter + 1;
          return (
            <li key={row.label} className={`flex items-center gap-3 py-3 ${i < rows.length - 1 ? "border-b border-[#f2f4f7]" : ""}`}>
              {done ? <Tick /> : current ? <Spinner /> : <Dot />}
              <span className={`flex-1 text-[15px] ${current ? "font-semibold" : done ? "" : "text-muted"}`}>{row.label}</span>
              {row.note && done ? <span className="text-[13px] text-muted">{row.note}</span> : null}
            </li>
          );
        })}
      </ul>
      <p className="text-center text-[13px] leading-[19px] text-muted">The time recorded is the server&apos;s time, not your phone&apos;s.</p>
    </section>
  );
}

/** Design 5: why it failed, with the numbers. */
function Rejected({
  outcome,
  logged,
  onRetry,
  onBack,
}: {
  outcome: Extract<AttendanceOutcome, { ok: false }>;
  logged: boolean;
  onRetry: () => void;
  onBack: () => void;
}) {
  const d = outcome.detail;
  const showDistance = outcome.code === "outside_area" && d?.distanceM !== undefined && d.radiusM;
  const share = showDistance ? Math.min(100, Math.round((d!.radiusM! / d!.distanceM!) * 100)) : 0;
  return (
    <section role="alert" className="flex flex-col gap-4">
      <div className="flex flex-col items-center gap-3 text-center">
        <div className="flex h-20 w-20 items-center justify-center rounded-full bg-danger-soft">
          <PinIcon className="h-9 w-9 text-danger" />
        </div>
        <h2 className="text-2xl leading-[30px] font-bold">{outcome.title}</h2>
        <p className="text-[15px] leading-[22px] text-muted">{outcome.message}</p>
      </div>

      {showDistance ? (
        <div className="flex flex-col gap-3.5 rounded-[14px] border border-line bg-white p-[18px]">
          <div>
            <div className="mb-2 flex justify-between text-sm">
              <span className="text-muted">Your distance</span>
              <span className="font-bold text-danger">{formatDistance(d!.distanceM)}</span>
            </div>
            <div className="relative h-2 rounded bg-[#f2f4f7]">
              <div className="absolute inset-y-0 left-0 rounded bg-brand" style={{ width: `${share}%` }} />
              <div className="absolute -top-1 right-0 h-4 w-4 rounded-full border-2 border-white bg-danger" />
            </div>
            <div className="mt-1.5 flex justify-between text-xs text-muted">
              <span>Allowed: within {d!.radiusM} m</span>
              <span>You</span>
            </div>
          </div>
          {d!.accuracyM !== undefined ? (
            <div className="flex justify-between border-t border-[#f2f4f7] pt-3 text-sm">
              <span className="text-muted">GPS accuracy</span>
              <span className="font-medium">±{d!.accuracyM} m</span>
            </div>
          ) : null}
        </div>
      ) : null}

      <div className="mt-2 flex flex-col gap-2.5">
        {logged ? <p className="text-center text-xs text-muted">This attempt was recorded for your administrator.</p> : null}
        <button type="button" onClick={onRetry} className="h-[52px] rounded-xl bg-brand text-base font-semibold text-white">
          Try again
        </button>
        <button type="button" onClick={onBack} className="p-2.5 text-[15px] font-medium text-brand">
          Back to Today
        </button>
      </div>
    </section>
  );
}

function PinIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z" />
      <circle cx="12" cy="10" r="2.5" />
    </svg>
  );
}

function ClockIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  );
}

const Tick = () => (
  <svg className="h-[22px] w-[22px] text-good" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="10" />
    <path d="M7.5 12l3 3 6-6" />
  </svg>
);
const Spinner = () => (
  <svg className="h-[22px] w-[22px] animate-spin text-brand" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
    <path d="M12 2a10 10 0 1 0 10 10" />
  </svg>
);
const Dot = () => (
  <svg className="h-[22px] w-[22px] text-[#d0d5dd]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <circle cx="12" cy="12" r="10" />
  </svg>
);

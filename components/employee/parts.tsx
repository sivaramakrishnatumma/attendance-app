import Link from "next/link";
import type { ReactNode } from "react";
import { Bone } from "@/components/skeletons";

/** Phone-width page frame used by the employee screens. */
export function Screen({
  title,
  subtitle,
  busy,
  children,
}: {
  title: string;
  subtitle?: string;
  busy?: boolean;
  children?: ReactNode;
}) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[420px] flex-col gap-4 px-6 pt-12 pb-7" aria-busy={busy || undefined}>
      <div>
        <h1 className="mb-2 text-2xl leading-[30px] font-bold">{title}</h1>
        {subtitle ? <p className="text-[15px] leading-[22px] text-muted">{subtitle}</p> : null}
      </div>
      {busy ? (
        <div className="flex flex-col gap-3">
          <span className="sr-only">Checking this phone…</span>
          <Bone className="h-24 w-full rounded-[14px]" />
          <Bone className="h-[52px] w-full rounded-xl" />
        </div>
      ) : (
        children
      )}
    </main>
  );
}

export function WarningNote({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-start gap-2.5 rounded-xl border border-[#fedf89] bg-warn-soft p-3.5">
      <svg className="mt-px h-[18px] w-[18px] flex-none text-warn" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 9v4M12 17h.01" />
        <path d="M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" />
      </svg>
      <p className="text-[13px] leading-[19px] text-[#7a2e0e]">{children}</p>
    </div>
  );
}

export function CheckCircle() {
  return (
    <div className="flex h-7 w-7 flex-none items-center justify-center rounded-full bg-brand">
      <svg className="h-4 w-4 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M5 12l5 5L19 8" />
      </svg>
    </div>
  );
}

export function PendingCircle() {
  return (
    <div className="flex h-7 w-7 flex-none items-center justify-center rounded-full border-2 border-warn bg-warn-soft">
      <svg className="h-3.5 w-3.5 text-warn" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </svg>
    </div>
  );
}

export function Unsupported() {
  return (
    <Screen title="This browser can't be used">
      <p className="text-[15px] leading-[22px] text-muted">
        Attendance needs a browser that can keep a secure key, such as Chrome on Android or Safari on iPhone (added to
        the Home Screen). Private or incognito windows don&apos;t work.
      </p>
    </Screen>
  );
}

/** Design 9: the phone was revoked, blocked or rejected. */
export function PhoneNotUsable({ state, decidedAt }: { state: "rejected" | "revoked" | "blocked"; decidedAt: string | null }) {
  const verb = state === "rejected" ? "did not approve" : state === "revoked" ? "revoked" : "blocked";
  const when = decidedAt ? ` on ${new Date(decidedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}` : "";
  return (
    <section className="flex flex-col gap-3.5 rounded-[20px] border border-line bg-white p-6">
      <div className="flex h-14 w-14 items-center justify-center rounded-full bg-danger-soft">
        <svg className="h-7 w-7 text-danger" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M8 2h8a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zM11 18h2M4 4l16 16" />
        </svg>
      </div>
      <h2 className="text-xl leading-[26px] font-bold">This phone can&apos;t record attendance</h2>
      <p className="text-[15px] leading-[22px] text-muted">
        Your administrator {verb} this phone{when}. If you have a new phone or think this is a mistake, request a
        replacement.
      </p>
      <Link
        href="/register-device"
        className="flex h-12 items-center justify-center rounded-xl bg-brand text-[15px] font-semibold text-white"
      >
        Request replacement
      </Link>
      <p className="text-[13px] leading-[19px] text-muted">Your administrator must approve the new phone.</p>
    </section>
  );
}

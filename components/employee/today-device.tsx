"use client";

import { useRouter } from "next/navigation";
import { useDevice, type DeviceView } from "@/lib/client/use-device";
import { PhoneCheckSkeleton } from "@/components/skeletons";
import { PhoneNotUsable } from "./parts";

/**
 * The phone part of the Today screen. Sends an unregistered or waiting phone to registration,
 * shows the blocked state, or the approved phone's name.
 */
export function TodayDevice({ children }: { children?: React.ReactNode }) {
  const router = useRouter();
  const { view, refresh } = useDevice((fresh) => {
    if (needsRegistration(fresh)) router.replace("/register-device");
  });
  const mustRegister = needsRegistration(view);

  if (view.kind === "loading" || mustRegister) {
    return <PhoneCheckSkeleton />;
  }
  if (view.kind === "unsupported") {
    return (
      <p className="rounded-xl border border-line bg-white p-4 text-sm text-muted">
        This browser can&apos;t keep a secure key. Use Chrome on Android or Safari on iPhone (added to the Home Screen),
        not a private window.
      </p>
    );
  }
  if (view.kind === "error") {
    return (
      <div className="flex flex-col gap-2 rounded-xl border border-line bg-white p-4 text-sm text-muted">
        <span role="alert">{view.message}</span>
        <button type="button" onClick={refresh} className="self-start font-semibold text-brand">
          Try again
        </button>
      </div>
    );
  }
  if (view.kind !== "known") return null;
  if (view.state === "active") {
    return (
      <>
        {children}
        <div className="flex items-center gap-2.5 rounded-xl border border-line bg-white px-3.5 py-3">
        <svg className="h-[18px] w-[18px] text-good" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <rect x="6" y="2" width="12" height="20" rx="2" />
          <path d="M11 18h2" />
        </svg>
        <span className="flex-1 text-sm">{view.name}</span>
        <span className="text-[13px] font-semibold text-good">Approved</span>
        </div>
      </>
    );
  }
  return <PhoneNotUsable state={view.state as "rejected" | "revoked" | "blocked"} decidedAt={view.decidedAt} />;
}

function needsRegistration(view: DeviceView): boolean {
  return view.kind === "none" || (view.kind === "known" && view.state === "pending");
}

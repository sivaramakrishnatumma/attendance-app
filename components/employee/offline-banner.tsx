"use client";

import { useSyncExternalStore } from "react";

function subscribe(onChange: () => void) {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}

/** Shown while the phone has no connection: attendance is never saved offline. */
export function OfflineBanner() {
  const online = useSyncExternalStore(
    subscribe,
    () => navigator.onLine,
    () => true,
  );
  if (online) return null;
  return (
    <div role="status" className="flex items-start gap-2.5 rounded-xl border border-line bg-[#f2f4f7] p-3.5">
      <svg className="mt-px h-[18px] w-[18px] flex-none text-[#344054]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M2 8.8a15 15 0 0 1 20 0M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0M12 20h.01M3 3l18 18" />
      </svg>
      <p className="text-[13px] leading-[19px] text-[#344054]">
        <strong>You&apos;re offline.</strong> Attendance can only be recorded with an internet connection. Nothing is saved
        for later.
      </p>
    </div>
  );
}

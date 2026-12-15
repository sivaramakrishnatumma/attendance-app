"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ClockIcon } from "@/components/ui";

type Props = {
  error: unknown;
  retry: () => void;
  /** Where "Go to home" leads: the employee app or the admin portal. */
  home?: "/" | "/admin";
};

/** Reads the reference Next.js attaches to server errors; the same id appears in the host's logs. */
function referenceOf(error: unknown): string | undefined {
  if (error && typeof error === "object" && "digest" in error && typeof error.digest === "string") {
    return error.digest;
  }
  return undefined;
}

/** Full-page message shown when a screen fails to load, instead of a blank page. */
export function ErrorScreen({ error, retry, home = "/" }: Props) {
  const [offline, setOffline] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const reference = referenceOf(error);

  useEffect(() => {
    console.error(error);
    const update = () => setOffline(!navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, [error]);

  function tryAgain() {
    setRetrying(true);
    retry();
    // retry() re-renders this screen if it fails again; let the button work again after a moment.
    setTimeout(() => setRetrying(false), 1500);
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[420px] flex-col justify-center px-6 py-10">
      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-danger-soft">
        <ClockIcon className="h-6 w-6 text-danger" />
      </div>
      <h1 className="mt-6 mb-2 text-2xl font-bold">
        {offline ? "You're offline" : "This page couldn't load"}
      </h1>
      <p className="text-[15px] leading-[22px] text-muted">
        {offline
          ? "Connect to the internet, then try again."
          : "Something went wrong on our side. Please try again in a moment. If it keeps happening, tell your administrator."}
      </p>
      {reference && !offline && (
        <p className="mt-3 text-[13px] text-muted">
          Reference: <span className="font-mono select-all">{reference}</span>
        </p>
      )}
      <button
        type="button"
        onClick={tryAgain}
        disabled={retrying}
        className="mt-7 h-[52px] rounded-xl bg-brand px-5 text-base font-semibold text-white hover:bg-brand-dark disabled:opacity-60"
      >
        {retrying ? "Trying again…" : "Try again"}
      </button>
      <Link href={home} className="mt-4 text-center text-sm font-semibold text-brand underline-offset-2 hover:underline">
        Go to home
      </Link>
    </main>
  );
}

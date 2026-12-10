"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { postJson } from "@/lib/client/api";
import { deviceKeysSupported, loadDevice, signWithDevice, type StoredDevice } from "@/lib/client/device-key";
import { statusMessage, type DeviceState } from "@/lib/device/messages";

export type DeviceView =
  | { kind: "loading" }
  | { kind: "unsupported" }
  | { kind: "error"; message: string; signedOut?: boolean }
  /** No key on this phone, or the server doesn't recognise it. */
  | { kind: "none"; hasOtherApprovedPhone: boolean }
  | {
      kind: "known";
      state: Exclude<DeviceState, "unknown">;
      name: string;
      requestedAt: string;
      decidedAt: string | null;
      device: StoredDevice;
    };

/** Reads this phone's key and asks the server (with a signed request) what state it is in. */
export async function checkDevice(): Promise<DeviceView> {
  if (!deviceKeysSupported()) return { kind: "unsupported" };
  let device: StoredDevice | null;
  try {
    device = await loadDevice();
  } catch {
    return { kind: "unsupported" };
  }
  if (!device?.deviceId) {
    const result = await postJson<{ hasOtherApprovedPhone?: boolean }>("/api/device/status", { deviceId: null });
    if (!result.ok) return { kind: "error", message: result.message, signedOut: result.code === "signed_out" };
    return { kind: "none", hasOtherApprovedPhone: !!result.hasOtherApprovedPhone };
  }

  const issuedAt = Date.now();
  const signature = await signWithDevice(device, statusMessage(device.deviceId, issuedAt));
  const result = await postJson<{
    state: DeviceState;
    name?: string;
    requestedAt?: string;
    decidedAt?: string | null;
    hasOtherApprovedPhone?: boolean;
  }>("/api/device/status", { deviceId: device.deviceId, issuedAt, signature });

  if (!result.ok) {
    return { kind: "error", message: result.message, signedOut: result.code === "signed_out" };
  }
  if (result.state === "unknown") return { kind: "none", hasOtherApprovedPhone: !!result.hasOtherApprovedPhone };
  return {
    kind: "known",
    state: result.state,
    name: result.name ?? "",
    requestedAt: result.requestedAt ?? "",
    decidedAt: result.decidedAt ?? null,
    device,
  };
}

/**
 * This phone's device state. `onFresh` runs with each new answer from the server; act on it
 * (e.g. redirect) there, not on `view`: Next.js keeps a page's state when you navigate away and
 * back, so `view` can briefly hold an old answer.
 */
export function useDevice(onFresh?: (view: DeviceView) => void): { view: DeviceView; refresh: () => Promise<void> } {
  const router = useRouter();
  const [view, setView] = useState<DeviceView>({ kind: "loading" });
  const onFreshRef = useRef(onFresh);
  useEffect(() => {
    onFreshRef.current = onFresh;
  });

  const apply = useCallback(
    (next: DeviceView) => {
      setView(next);
      if (next.kind === "error" && next.signedOut) {
        router.replace("/login");
        return;
      }
      onFreshRef.current?.(next);
    },
    [router],
  );

  const refresh = useCallback(async () => {
    apply(await checkDevice());
  }, [apply]);

  useEffect(() => {
    let cancelled = false;
    checkDevice().then((next) => {
      if (!cancelled) apply(next);
    });
    return () => {
      cancelled = true;
    };
  }, [apply]);

  return { view, refresh };
}

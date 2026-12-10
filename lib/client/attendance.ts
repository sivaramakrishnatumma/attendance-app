"use client";

import { attendanceMessage, type AttendanceAction } from "@/lib/attendance/rules";
import { postJson } from "@/lib/client/api";
import { loadDevice, signWithDevice } from "@/lib/client/device-key";

export type Step = "phone" | "location" | "checks" | "done";

export type RejectDetail = { distanceM?: number; radiusM?: number; accuracyM?: number; maxAccuracyM?: number };

export type AttendanceOutcome =
  | { ok: true; action: AttendanceAction; at: string; workedMinutes?: number | null; distanceM: number; accuracyM: number }
  | {
      ok: false;
      code: string;
      title: string;
      message: string;
      detail?: RejectDetail;
    };

/** Reads one fresh, high-accuracy GPS position. Never a cached one. */
function readPosition(): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    if (!("geolocation" in navigator)) {
      reject(Object.assign(new Error("unsupported"), { code: -1 }));
      return;
    }
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: true,
      maximumAge: 0,
      timeout: 15_000,
    });
  });
}

/**
 * Runs a check-in or check-out: get a challenge, read GPS, sign everything with the device key,
 * submit. `onStep` reports progress for the verifying screen.
 */
export async function recordAttendance(
  action: AttendanceAction,
  onStep: (step: Step, info?: { accuracyM?: number }) => void,
): Promise<AttendanceOutcome> {
  const device = await loadDevice().catch(() => null);
  if (!device?.deviceId) {
    return { ok: false, code: "device_not_approved", title: "This phone isn't registered", message: "Register this phone first." };
  }

  onStep("phone");
  const challenge = await postJson<{ nonce: string }>("/api/attendance/challenge", { action, deviceId: device.deviceId });
  if (!challenge.ok) return { ok: false, code: challenge.code, title: titleFor(challenge.code), message: challenge.message };

  onStep("location");
  let position: GeolocationPosition;
  try {
    position = await readPosition();
  } catch (e) {
    const code = (e as { code?: number }).code;
    if (code === 1) {
      return {
        ok: false,
        code: "location_denied",
        title: "Location access is turned off",
        message: "Check-in and check-out need your location at that moment. Turn on location for this app in your phone settings, then try again.",
      };
    }
    return {
      ok: false,
      code: "location_unavailable",
      title: "Couldn't find your location",
      message: "Your phone couldn't get a GPS fix. Step near a window or outside and try again.",
    };
  }

  const fields = {
    action,
    nonce: challenge.nonce,
    deviceId: device.deviceId,
    lat: position.coords.latitude,
    lng: position.coords.longitude,
    accuracyM: Math.round(position.coords.accuracy * 10) / 10,
    takenAt: Math.round(position.timestamp),
    signedAt: Date.now(),
  };
  onStep("checks", { accuracyM: fields.accuracyM });
  const signature = await signWithDevice(device, attendanceMessage(fields));
  const result = await postJson<{ action: AttendanceAction; at: string; workedMinutes?: number | null; distanceM: number }>(
    "/api/attendance/submit",
    { ...fields, signature },
  );
  if (!result.ok) {
    const extra = result as unknown as { title?: string; detail?: RejectDetail };
    return { ok: false, code: result.code, title: extra.title ?? titleFor(result.code), message: result.message, detail: extra.detail };
  }
  onStep("done");
  return { ok: true, action: result.action, at: result.at, workedMinutes: result.workedMinutes, distanceM: result.distanceM, accuracyM: fields.accuracyM };
}

function titleFor(code: string): string {
  if (code === "offline") return "You're offline";
  if (code === "network") return "Couldn't reach the server";
  if (code === "device_not_approved") return "This phone isn't approved";
  if (code === "too_many") return "Too many tries";
  return "Attendance wasn't recorded";
}

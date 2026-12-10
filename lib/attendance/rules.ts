// Pure attendance rules: no database, no clock of their own. Shared by the server and the tests.

export type AttendanceAction = "check_in" | "check_out";

/** How old a GPS reading may be (by the phone's own clock) when the request is signed. */
export const MAX_LOCATION_AGE_MS = 30_000;
/** How long a challenge can be used. */
export const CHALLENGE_TTL_MS = 60_000;

/** Great-circle distance in metres (haversine, mean Earth radius). */
export function distanceMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6_371_008.8;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(lat2 - lat1);
  const dLng = rad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
}

/** The office-local calendar date ("YYYY-MM-DD") and weekday (0 = Sunday) of an instant. */
export function officeDay(instant: Date, timeZone: string): { date: string; weekday: number } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "short",
  }).formatToParts(instant);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  const weekday = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(get("weekday"));
  return { date: `${get("year")}-${get("month")}-${get("day")}`, weekday };
}

/**
 * The exact text the phone signs for a check-in or check-out. Built the same way on both sides
 * (JSON of an array), so numbers print identically.
 */
export function attendanceMessage(fields: {
  action: AttendanceAction;
  nonce: string;
  deviceId: string;
  lat: number;
  lng: number;
  accuracyM: number;
  takenAt: number;
  signedAt: number;
}): string {
  const { action, nonce, deviceId, lat, lng, accuracyM, takenAt, signedAt } = fields;
  return JSON.stringify(["attendance-app", action, nonce, deviceId, lat, lng, accuracyM, takenAt, signedAt]);
}

export type LocationVerdict =
  | { ok: true; distanceM: number }
  | { ok: false; code: "stale_location" | "low_accuracy" | "outside_area"; distanceM: number };

/** Applies the location rules in order: fresh reading, accuracy limit, then distance to the office. */
export function judgeLocation(input: {
  lat: number;
  lng: number;
  accuracyM: number;
  takenAt: number;
  signedAt: number;
  office: { lat: number; lng: number; radiusM: number; maxAccuracyM: number };
}): LocationVerdict {
  const distanceM = Math.round(distanceMeters(input.lat, input.lng, input.office.lat, input.office.lng));
  const age = input.signedAt - input.takenAt;
  if (age > MAX_LOCATION_AGE_MS || age < -5_000) return { ok: false, code: "stale_location", distanceM };
  if (input.accuracyM > input.office.maxAccuracyM) return { ok: false, code: "low_accuracy", distanceM };
  if (distanceM > input.office.radiusM) return { ok: false, code: "outside_area", distanceM };
  return { ok: true, distanceM };
}

/** What each rejection says to the employee. */
export function rejectionMessage(
  code: string,
  detail: { distanceM?: number; radiusM?: number; accuracyM?: number; maxAccuracyM?: number; action?: AttendanceAction } = {},
): { title: string; message: string } {
  const verb = detail.action === "check_out" ? "Check-out" : "Check-in";
  switch (code) {
    case "outside_area":
      return {
        title: "You're outside the office area",
        message: `${verb} wasn't recorded. You're ${formatDistance(detail.distanceM)} from the office; it works within ${detail.radiusM} m.`,
      };
    case "low_accuracy":
      return {
        title: "GPS signal too weak",
        message: `Your location is accurate to ±${Math.round(detail.accuracyM ?? 0)} m; it needs ±${detail.maxAccuracyM} m or better. Step near a window and try again.`,
      };
    case "stale_location":
      return { title: "Location is out of date", message: "Your phone gave an old location. Try again." };
    case "weekly_off":
      return { title: "Today is a weekly off", message: "Check-in and check-out are closed today." };
    case "office_not_set":
      return { title: "Office location not set", message: "Your administrator hasn't set the office location yet." };
    case "device_not_approved":
      return { title: "This phone isn't approved", message: "Only your approved phone can record attendance." };
    case "bad_signature":
      return { title: "This phone couldn't be verified", message: "Try again. If it keeps happening, register this phone again." };
    case "challenge_invalid":
      return { title: "That took too long", message: "The request expired before it was sent. Try again." };
    case "already_checked_in":
      return { title: "Already checked in", message: "You've already checked in today." };
    case "already_checked_out":
      return { title: "Already checked out", message: "You've already checked out today." };
    case "not_checked_in":
      return { title: "Not checked in", message: "You need to check in today before you can check out." };
    default:
      return { title: "Something went wrong", message: "Attendance wasn't recorded. Try again." };
  }
}

export function formatDistance(meters: number | undefined): string {
  if (meters === undefined) return "too far";
  return meters >= 1000 ? `${(meters / 1000).toFixed(1)} km` : `${Math.round(meters)} m`;
}

export function formatWorked(minutes: number | null | undefined): string {
  if (minutes === null || minutes === undefined) return "—";
  return `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, "0")}m`;
}

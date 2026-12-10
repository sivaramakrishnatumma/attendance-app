// How a day's status is decided (plan: Data model). Pure: no database, no clock of its own.

export type DayStatus =
  | "present" // checked in and out
  | "checked_in" // today, checked in, not out yet
  | "missed_checkout" // a past day with check-in but no check-out (counts as present, no hours)
  | "absent" // a past working day with no check-in
  | "not_checked_in" // today, nothing yet
  | "weekly_off";

export type DayRecord = {
  checkInAt: Date | string | null;
  checkOutAt: Date | string | null;
  workedMinutes: number | null;
  statusOverride: "present" | "absent" | null;
};

export function dayStatus(input: {
  date: string; // YYYY-MM-DD, office time
  today: string; // YYYY-MM-DD, office time
  isWeeklyOff: boolean;
  record: DayRecord | null;
}): DayStatus {
  const { date, today, isWeeklyOff, record } = input;
  if (record?.statusOverride === "absent") return "absent";
  if (record?.statusOverride === "present") {
    return record.checkInAt && !record.checkOutAt && date < today ? "missed_checkout" : "present";
  }
  if (record?.checkInAt) {
    if (record.checkOutAt) return "present";
    return date === today ? "checked_in" : "missed_checkout";
  }
  if (isWeeklyOff) return "weekly_off";
  return date === today ? "not_checked_in" : "absent";
}

/** True for statuses that count as a day present. */
export const countsAsPresent = (s: DayStatus) => s === "present" || s === "checked_in" || s === "missed_checkout";

export const STATUS_LABEL: Record<DayStatus, string> = {
  present: "Present",
  checked_in: "Checked in",
  missed_checkout: "Missed check-out",
  absent: "Absent",
  not_checked_in: "Not checked in",
  weekly_off: "Weekly off",
};

// ---- Calendar helpers on "YYYY-MM-DD" / "YYYY-MM" strings (no time zones involved). ----

export function monthOf(date: string): string {
  return date.slice(0, 7);
}

export function isMonth(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
}

export function shiftMonth(month: string, by: number): string {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y!, m! - 1 + by, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

/** Every date of a month, from `from` to `to` inclusive, newest first. */
export function datesInMonth(month: string, from: string, to: string): { date: string; weekday: number }[] {
  const [y, m] = month.split("-").map(Number);
  const days = new Date(Date.UTC(y!, m!, 0)).getUTCDate();
  const out: { date: string; weekday: number }[] = [];
  for (let day = days; day >= 1; day--) {
    const date = `${month}-${String(day).padStart(2, "0")}`;
    if (date < from || date > to) continue;
    out.push({ date, weekday: new Date(Date.UTC(y!, m! - 1, day)).getUTCDay() });
  }
  return out;
}

export function monthLabel(month: string): string {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y!, m! - 1, 1)).toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" });
}

export function isDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

/** Every date from `from` to `to` inclusive, newest first, with its weekday. */
export function datesBetween(from: string, to: string): { date: string; weekday: number }[] {
  const out: { date: string; weekday: number }[] = [];
  const end = Date.parse(`${from}T00:00:00Z`);
  for (let t = Date.parse(`${to}T00:00:00Z`); t >= end; t -= 86_400_000) {
    const d = new Date(t);
    out.push({ date: d.toISOString().slice(0, 10), weekday: d.getUTCDay() });
  }
  return out;
}

/** Number of days from `from` to `to` inclusive. */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000) + 1;
}

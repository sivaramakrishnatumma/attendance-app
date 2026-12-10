// Validation rules shared by the admin forms (browser) and the API (server).
import { z } from "zod";

export const employeeFields = z.object({
  employeeCode: z
    .string()
    .trim()
    .min(2, "Employee ID needs at least 2 characters.")
    .max(20, "Employee ID can be at most 20 characters.")
    .regex(/^[A-Za-z0-9_-]+$/, "Employee ID can use letters, numbers, - and _ only."),
  name: z.string().trim().min(2, "Enter the full name.").max(100, "Name is too long."),
  email: z.string().trim().max(254).pipe(z.email("Enter a valid email address.")),
  mobile: z
    .string()
    .trim()
    .regex(/^\+?[0-9][0-9 -]{6,18}[0-9]$/, "Enter a valid mobile number, for example +91 98765 43210."),
});
export type EmployeeFields = z.infer<typeof employeeFields>;

export const temporaryPassword = z
  .string()
  .min(10, "The temporary password needs at least 10 characters.")
  .max(200);

export const newEmployee = employeeFields.extend({ temporaryPassword });

export const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

export const officeSettingsInput = z.object({
  name: z.string().trim().min(1, "Enter the office name.").max(100),
  address: z.string().trim().max(300),
  latitude: z.number("Enter the latitude.").min(-90, "Latitude must be between -90 and 90.").max(90, "Latitude must be between -90 and 90."),
  longitude: z
    .number("Enter the longitude.")
    .min(-180, "Longitude must be between -180 and 180.")
    .max(180, "Longitude must be between -180 and 180."),
  radiusM: z.number().int().min(10, "Radius must be at least 10 m.").max(5000, "Radius can be at most 5000 m."),
  maxAccuracyM: z
    .number()
    .int()
    .min(5, "Accuracy limit must be at least 5 m.")
    .max(1000, "Accuracy limit can be at most 1000 m."),
  weeklyOffs: z
    .array(z.number().int().min(0).max(6))
    .max(6, "At least one day must be a working day.")
    .transform((days) => [...new Set(days)].sort()),
  timezone: z.string().refine(isTimeZone, "Choose a valid time zone."),
  requireDeviceApproval: z.boolean(),
});
export type OfficeSettingsInput = z.infer<typeof officeSettingsInput>;

function isTimeZone(value: string): boolean {
  try {
    new Intl.DateTimeFormat("en", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

/** A readable random temporary password, e.g. "kite-7Fq2-river". No look-alike characters. */
export function generateTemporaryPassword(): string {
  const alphabet = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  const chars = Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
  return `${chars.slice(0, 4)}-${chars.slice(4, 8)}-${chars.slice(8, 12)}`;
}

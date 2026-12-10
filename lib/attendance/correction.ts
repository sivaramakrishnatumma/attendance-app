import { z } from "zod";

const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use a time like 09:30.");

/** A correction from the admin. Shared by the form (browser) and the API (server). */
export const correctionInput = z
  .object({
    employeeId: z.uuid(),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    status: z.enum(["present", "absent"]),
    checkIn: hhmm.nullable(),
    checkOut: hhmm.nullable(),
    reason: z.string().trim().min(5, "Give a reason (at least 5 characters).").max(500, "Keep the reason under 500 characters."),
  })
  .superRefine((v, ctx) => {
    if (v.status === "present" && !v.checkIn) {
      ctx.addIssue({ code: "custom", path: ["checkIn"], message: "Enter the check-in time." });
    }
    if (v.status === "present" && !v.checkIn && v.checkOut) {
      ctx.addIssue({ code: "custom", path: ["checkIn"], message: "A check-out needs a check-in." });
    }
    if (v.status === "present" && v.checkIn && v.checkOut && v.checkOut <= v.checkIn) {
      ctx.addIssue({ code: "custom", path: ["checkOut"], message: "Check-out must be after check-in." });
    }
  });
export type CorrectionInput = z.infer<typeof correctionInput>;

/** Minutes between two "HH:MM" times on the same day. */
export function minutesBetween(from: string, to: string): number {
  const m = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
  return m(to) - m(from);
}

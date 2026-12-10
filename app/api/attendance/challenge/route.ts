import { randomBytes } from "node:crypto";
import { and, eq, gt, lt, sql } from "drizzle-orm";
import { z } from "zod";
import { CHALLENGE_TTL_MS } from "@/lib/attendance/rules";
import { employeeApi } from "@/lib/auth/guards";
import { db, schema } from "@/lib/db";
import { fail, ok, readBody } from "@/lib/http";

const Body = z.object({ action: z.enum(["check_in", "check_out"]), deviceId: z.uuid() });
const MAX_PER_MINUTE = 10;

const { attendanceChallenges, devices } = schema;

/** Issues a single-use, 60-second challenge that the phone must sign along with its location. */
export async function POST(request: Request) {
  const { session, error } = await employeeApi(request);
  if (error) return error;
  const parsed = await readBody(request, Body);
  if (parsed.error) return parsed.error;
  const { action, deviceId } = parsed.data;
  const employeeId = session.employee.id;

  const [device] = await db()
    .select({ status: devices.status })
    .from(devices)
    .where(and(eq(devices.id, deviceId), eq(devices.employeeId, employeeId)))
    .limit(1);
  if (!device || device.status !== "active") {
    return fail(403, "device_not_approved", "Only your approved phone can record attendance.");
  }

  const [recent] = await db()
    .select({ n: sql<number>`count(*)::int` })
    .from(attendanceChallenges)
    .where(and(eq(attendanceChallenges.employeeId, employeeId), gt(attendanceChallenges.createdAt, sql`now() - interval '1 minute'`)));
  if ((recent?.n ?? 0) >= MAX_PER_MINUTE) {
    return fail(429, "too_many", "Too many tries. Wait a minute and try again.");
  }

  // Tidy up this employee's old challenges.
  await db()
    .delete(attendanceChallenges)
    .where(and(eq(attendanceChallenges.employeeId, employeeId), lt(attendanceChallenges.expiresAt, sql`now() - interval '1 hour'`)));

  const nonce = randomBytes(32).toString("base64url");
  await db()
    .insert(attendanceChallenges)
    .values({
      nonce,
      employeeId,
      deviceId,
      action,
      expiresAt: sql`now() + ${sql.raw(`interval '${CHALLENGE_TTL_MS / 1000} seconds'`)}`,
    });
  return ok({ nonce });
}

import { and, eq, gt, isNotNull, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { audit } from "@/lib/audit";
import { attendanceMessage, judgeLocation, officeDay, rejectionMessage, type AttendanceAction } from "@/lib/attendance/rules";
import { logAttempt } from "@/lib/attendance/server";
import { employeeApi } from "@/lib/auth/guards";
import { db, schema } from "@/lib/db";
import { verifySignature } from "@/lib/device/verify";
import { clientIp, fail, ok, readBody } from "@/lib/http";
import { getOfficeSettings, isOfficeLocationSet } from "@/lib/settings";

const Body = z.object({
  action: z.enum(["check_in", "check_out"]),
  deviceId: z.uuid(),
  nonce: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  accuracyM: z.number().nonnegative().max(100_000),
  takenAt: z.number().int().positive(),
  signedAt: z.number().int().positive(),
  signature: z.string().regex(/^[A-Za-z0-9_-]{86}$/),
});

const { devices, attendanceChallenges, attendance } = schema;

/**
 * Records a check-in or check-out. Every check runs here on the server, in this order:
 * session → approved phone + valid signature → unused, unexpired challenge (used up now) →
 * working day → office location set → fresh reading → accuracy → distance → no duplicate.
 * The time saved is the database's clock, never the phone's.
 */
export async function POST(request: Request) {
  const { session, error } = await employeeApi(request);
  if (error) return error;
  const parsed = await readBody(request, Body);
  if (parsed.error) return parsed.error;
  const input = parsed.data;
  const employeeId = session.employee.id;
  const ip = clientIp(request);
  const action: AttendanceAction = input.action;

  const reject = async (code: string, status: number, extra: Record<string, number | undefined> = {}) => {
    await logAttempt({
      employeeId,
      deviceId: extra.knownDevice ? input.deviceId : null,
      action,
      reasonCode: code,
      lat: input.lat,
      lng: input.lng,
      accuracyM: input.accuracyM,
      distanceM: extra.distanceM ?? null,
      ip,
    });
    const { knownDevice: _known, ...shown } = extra;
    void _known;
    const { title, message } = rejectionMessage(code, { ...shown, action });
    return fail(status, code, message, { title, detail: shown });
  };

  // 1. The phone: approved, and the signature matches its registered key.
  const [device] = await db()
    .select()
    .from(devices)
    .where(and(eq(devices.id, input.deviceId), eq(devices.employeeId, employeeId)))
    .limit(1);
  if (!device || device.status !== "active") return reject("device_not_approved", 403, { knownDevice: device ? 1 : 0 });
  const message = attendanceMessage(input);
  if (!(await verifySignature(device.publicKey, message, input.signature))) {
    return reject("bad_signature", 403, { knownDevice: 1 });
  }

  // 2. The challenge: issued to this employee, phone and action; unused; not expired. Used up now.
  const used = await db()
    .update(attendanceChallenges)
    .set({ usedAt: sql`now()` })
    .where(
      and(
        eq(attendanceChallenges.nonce, input.nonce),
        eq(attendanceChallenges.employeeId, employeeId),
        eq(attendanceChallenges.deviceId, input.deviceId),
        eq(attendanceChallenges.action, action),
        isNull(attendanceChallenges.usedAt),
        gt(attendanceChallenges.expiresAt, sql`now()`),
      ),
    )
    .returning({ nonce: attendanceChallenges.nonce });
  if (used.length === 0) return reject("challenge_invalid", 409, { knownDevice: 1 });

  // 3. Day and office.
  const settings = await getOfficeSettings();
  const now = new Date();
  const { date: workDate, weekday } = officeDay(now, settings.timezone);
  if (settings.weeklyOffs.includes(weekday)) return reject("weekly_off", 422, { knownDevice: 1 });
  if (!isOfficeLocationSet(settings)) return reject("office_not_set", 422, { knownDevice: 1 });

  // 4. Location: fresh, accurate enough, inside the area.
  const verdict = judgeLocation({
    lat: input.lat,
    lng: input.lng,
    accuracyM: input.accuracyM,
    takenAt: input.takenAt,
    signedAt: input.signedAt,
    office: {
      lat: settings.latitude!,
      lng: settings.longitude!,
      radiusM: settings.radiusM,
      maxAccuracyM: settings.maxAccuracyM,
    },
  });
  const detail = {
    knownDevice: 1,
    distanceM: verdict.distanceM,
    radiusM: settings.radiusM,
    accuracyM: Math.round(input.accuracyM),
    maxAccuracyM: settings.maxAccuracyM,
  };
  if (!verdict.ok) return reject(verdict.code, 422, detail);

  // 5. Record it, once per day each. The database enforces "once".
  const where = { lat: input.lat, lng: input.lng, accuracyM: input.accuracyM, distanceM: verdict.distanceM };
  if (action === "check_in") {
    const inserted = await db()
      .insert(attendance)
      .values({
        employeeId,
        workDate,
        checkInAt: sql`now()`,
        checkInLat: where.lat,
        checkInLng: where.lng,
        checkInAccuracyM: where.accuracyM,
        checkInDistanceM: where.distanceM,
        checkInDeviceId: device.id,
      })
      .onConflictDoNothing({ target: [attendance.employeeId, attendance.workDate] })
      .returning({ id: attendance.id, at: attendance.checkInAt });
    if (inserted.length === 0) return reject("already_checked_in", 409, detail);
    await afterSuccess(inserted[0]!.id, inserted[0]!.at!);
    return ok({ action, at: inserted[0]!.at!.toISOString(), distanceM: verdict.distanceM });
  }

  const updated = await db()
    .update(attendance)
    .set({
      checkOutAt: sql`now()`,
      checkOutLat: where.lat,
      checkOutLng: where.lng,
      checkOutAccuracyM: where.accuracyM,
      checkOutDistanceM: where.distanceM,
      checkOutDeviceId: device.id,
      workedMinutes: sql`floor(extract(epoch from (now() - ${attendance.checkInAt})) / 60)::int`,
      updatedAt: sql`now()`,
    })
    .where(
      and(
        eq(attendance.employeeId, employeeId),
        eq(attendance.workDate, workDate),
        isNotNull(attendance.checkInAt),
        isNull(attendance.checkOutAt),
      ),
    )
    .returning({ id: attendance.id, at: attendance.checkOutAt, workedMinutes: attendance.workedMinutes });
  if (updated.length === 0) {
    const [today] = await db()
      .select({ out: attendance.checkOutAt })
      .from(attendance)
      .where(and(eq(attendance.employeeId, employeeId), eq(attendance.workDate, workDate)))
      .limit(1);
    return reject(today?.out ? "already_checked_out" : "not_checked_in", 409, detail);
  }
  await afterSuccess(updated[0]!.id, updated[0]!.at!);
  return ok({
    action,
    at: updated[0]!.at!.toISOString(),
    workedMinutes: updated[0]!.workedMinutes,
    distanceM: verdict.distanceM,
  });

  async function afterSuccess(recordId: string, at: Date) {
    await db().update(devices).set({ lastUsedAt: sql`now()` }).where(eq(devices.id, device!.id));
    await audit({
      actor: { type: "employee", id: employeeId },
      action: action === "check_in" ? "attendance.checked_in" : "attendance.checked_out",
      targetType: "attendance",
      targetId: recordId,
      details: { workDate, at: at.toISOString(), distanceM: verdict.distanceM, accuracyM: Math.round(input.accuracyM), deviceId: device!.id },
      ip,
    });
  }
}

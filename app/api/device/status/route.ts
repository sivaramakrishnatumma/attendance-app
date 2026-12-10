import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { employeeApi } from "@/lib/auth/guards";
import { db, schema } from "@/lib/db";
import { statusMessage } from "@/lib/device/messages";
import { isFresh, signedFields, verifySignature } from "@/lib/device/verify";
import { getActiveDevice } from "@/lib/devices";
import { fail, ok, readBody } from "@/lib/http";

const Body = z.union([
  z.object({ deviceId: z.uuid(), ...signedFields }),
  // A phone with no key yet: only asks whether the employee already has an approved phone.
  z.object({ deviceId: z.null() }),
]);

/**
 * Tells the app what state this phone is in. The phone signs the request with its key, so a
 * phone that lost its key (cleared data, different browser) is reported as "unknown".
 */
export async function POST(request: Request) {
  const { session, error } = await employeeApi(request);
  if (error) return error;
  const parsed = await readBody(request, Body);
  if (parsed.error) return parsed.error;
  if (parsed.data.deviceId === null) {
    const active = await getActiveDevice(session.employee.id);
    return ok({ state: "unknown", hasOtherApprovedPhone: !!active });
  }
  const { deviceId, issuedAt, signature } = parsed.data;
  if (!isFresh(issuedAt)) {
    return fail(400, "clock", "Your phone's clock is wrong. Set it to automatic time and try again.");
  }

  const { devices } = schema;
  const [device] = await db()
    .select()
    .from(devices)
    .where(and(eq(devices.id, deviceId), eq(devices.employeeId, session.employee.id)))
    .limit(1);

  const verified = device ? await verifySignature(device.publicKey, statusMessage(deviceId, issuedAt), signature) : false;
  if (!device || !verified) {
    const active = await getActiveDevice(session.employee.id);
    return ok({ state: "unknown", hasOtherApprovedPhone: !!active });
  }

  return ok({
    state: device.status,
    name: device.name,
    requestedAt: device.requestedAt.toISOString(),
    decidedAt: device.decidedAt?.toISOString() ?? null,
  });
}

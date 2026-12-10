import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { audit } from "@/lib/audit";
import { employeeApi } from "@/lib/auth/guards";
import { db, schema } from "@/lib/db";
import { registerMessage } from "@/lib/device/messages";
import { isFresh, publicJwk, signedFields, verifySignature } from "@/lib/device/verify";
import { getActiveDevice } from "@/lib/devices";
import { clientIp, fail, ok, readBody } from "@/lib/http";
import { getOfficeSettings } from "@/lib/settings";

const Body = z.object({
  name: z.string().trim().min(1, "Give this phone a name.").max(60, "Use a shorter name (60 characters at most)."),
  consent: z.literal(true, "Please agree to the location notice to continue."),
  publicKey: publicJwk,
  ...signedFields,
});

const { devices } = schema;

/**
 * Registers this phone's public key for the signed-in employee. It waits for admin approval
 * (unless approval is switched off). Any earlier waiting request of theirs is replaced.
 */
export async function POST(request: Request) {
  const { session, error } = await employeeApi(request);
  if (error) return error;
  const parsed = await readBody(request, Body);
  if (parsed.error) return parsed.error;
  const { name, publicKey, issuedAt, signature } = parsed.data;
  const employeeId = session.employee.id;

  // The phone must prove it holds the private key for the public key it sends.
  if (!isFresh(issuedAt)) {
    return fail(400, "clock", "Your phone's clock is wrong. Set it to automatic time and try again.");
  }
  if (!(await verifySignature(publicKey, registerMessage(employeeId, issuedAt), signature))) {
    return fail(400, "bad_signature", "This phone couldn't be verified. Please try again.");
  }

  const settings = await getOfficeSettings();
  const current = await getActiveDevice(employeeId);
  const userAgent = request.headers.get("user-agent")?.slice(0, 400) ?? null;

  const created = await db().transaction(async (tx) => {
    // Replace any earlier waiting request.
    const superseded = await tx
      .update(devices)
      .set({ status: "rejected", decidedAt: sql`now()` })
      .where(and(eq(devices.employeeId, employeeId), eq(devices.status, "pending")))
      .returning({ id: devices.id });

    if (!settings.requireDeviceApproval && current) {
      await tx.update(devices).set({ status: "revoked", decidedAt: sql`now()` }).where(eq(devices.id, current.id));
    }
    const [row] = await tx
      .insert(devices)
      .values({
        employeeId,
        name,
        publicKey,
        userAgent,
        status: settings.requireDeviceApproval ? "pending" : "active",
        replacesDeviceId: current?.id ?? null,
        decidedAt: settings.requireDeviceApproval ? null : sql`now()`,
      })
      .returning({ id: devices.id, status: devices.status });
    return { ...row!, superseded: superseded.map((s) => s.id) };
  });

  await audit({
    actor: { type: "employee", id: employeeId },
    action: created.status === "active" ? "device.registered_auto_approved" : "device.registered",
    targetType: "device",
    targetId: created.id,
    details: { name, replaces: current?.id ?? null, supersededRequests: created.superseded },
    ip: clientIp(request),
  });
  return ok({ deviceId: created.id, status: created.status });
}

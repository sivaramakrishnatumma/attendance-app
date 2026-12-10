import { and, eq, ne, sql } from "drizzle-orm";
import { z } from "zod";
import { audit } from "@/lib/audit";
import { adminApi } from "@/lib/auth/guards";
import { db, schema } from "@/lib/db";
import { canApply, getDevice, TRANSITIONS } from "@/lib/devices";
import { isUuid } from "@/lib/employees";
import { env } from "@/lib/env";
import { clientIp, fail, ok, readBody } from "@/lib/http";

const Body = z.object({ action: z.enum(["approve", "reject", "revoke", "block"]) });

const { devices } = schema;

/**
 * Admin decision on a phone. Approving makes it the employee's only active phone:
 * any other active phone of theirs is revoked in the same transaction.
 */
export async function POST(request: Request, ctx: RouteContext<"/api/admin/devices/[id]">) {
  const { error } = await adminApi(request);
  if (error) return error;
  const { id } = await ctx.params;
  if (!isUuid(id)) return fail(404, "not_found", "This phone no longer exists.");
  const parsed = await readBody(request, Body);
  if (parsed.error) return parsed.error;
  const { action } = parsed.data;

  const device = await getDevice(id);
  if (!device) return fail(404, "not_found", "This phone no longer exists.");
  if (!canApply(action, device.status)) {
    return fail(409, "already_handled", "This phone was already handled. Refresh the page.");
  }

  const to = TRANSITIONS[action].to;
  const revoked = await db().transaction(async (tx) => {
    let revokedIds: string[] = [];
    if (action === "approve") {
      const rows = await tx
        .update(devices)
        .set({ status: "revoked", decidedAt: sql`now()` })
        .where(and(eq(devices.employeeId, device.employeeId), eq(devices.status, "active"), ne(devices.id, id)))
        .returning({ id: devices.id });
      revokedIds = rows.map((r) => r.id);
    }
    // Only change it if it is still in the state we checked (two admins clicking at once).
    const updated = await tx
      .update(devices)
      .set({ status: to, decidedAt: sql`now()` })
      .where(and(eq(devices.id, id), eq(devices.status, device.status)))
      .returning({ id: devices.id });
    if (updated.length === 0) throw new StaleDecision();
    return revokedIds;
  }).catch((e: unknown) => {
    if (e instanceof StaleDecision) return null;
    throw e;
  });
  if (revoked === null) return fail(409, "already_handled", "This phone was already handled. Refresh the page.");

  await audit({
    actor: { type: "admin", id: env().ADMIN_USERNAME },
    action: `device.${action === "approve" ? "approved" : action === "reject" ? "rejected" : action === "revoke" ? "revoked" : "blocked"}`,
    targetType: "device",
    targetId: id,
    details: { employeeId: device.employeeId, name: device.name, from: device.status, revokedOldPhones: revoked },
    ip: clientIp(request),
  });
  return ok({ status: to, revoked });
}

class StaleDecision extends Error {}

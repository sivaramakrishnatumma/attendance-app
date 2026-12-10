import { eq, sql } from "drizzle-orm";
import { audit } from "@/lib/audit";
import { adminApi } from "@/lib/auth/guards";
import { db, schema } from "@/lib/db";
import { env } from "@/lib/env";
import { clientIp, ok, readBody } from "@/lib/http";
import { getOfficeSettings } from "@/lib/settings";
import { officeSettingsInput } from "@/lib/validation";

const FIELDS = [
  "name",
  "address",
  "latitude",
  "longitude",
  "radiusM",
  "maxAccuracyM",
  "weeklyOffs",
  "timezone",
  "requireDeviceApproval",
] as const;

/** Save office settings. Applies from the next check-in. */
export async function PUT(request: Request) {
  const { error } = await adminApi(request);
  if (error) return error;
  const parsed = await readBody(request, officeSettingsInput);
  if (parsed.error) return parsed.error;
  const next = parsed.data;
  const before = await getOfficeSettings();

  await db()
    .update(schema.officeSettings)
    .set({ ...next, updatedAt: sql`now()` })
    .where(eq(schema.officeSettings.id, 1));

  const changes = Object.fromEntries(
    FIELDS.filter((key) => JSON.stringify(before[key]) !== JSON.stringify(next[key])).map((key) => [
      key,
      { from: before[key], to: next[key] },
    ]),
  );
  if (Object.keys(changes).length > 0) {
    await audit({
      actor: { type: "admin", id: env().ADMIN_USERNAME },
      action: "settings.updated",
      targetType: "office_settings",
      targetId: "1",
      details: changes,
      ip: clientIp(request),
    });
  }
  return ok({ changed: Object.keys(changes) });
}

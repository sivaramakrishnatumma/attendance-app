import "server-only";
import { eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";

export type OfficeSettings = typeof schema.officeSettings.$inferSelect;

/** The single office settings row (created by the first migration). */
export async function getOfficeSettings(): Promise<OfficeSettings> {
  const [row] = await db().select().from(schema.officeSettings).where(eq(schema.officeSettings.id, 1)).limit(1);
  if (!row) throw new Error("office_settings row is missing; run npm run db:migrate");
  return row;
}

/** Check-in can't work until the office location has been saved. */
export function isOfficeLocationSet(settings: OfficeSettings): boolean {
  return settings.latitude !== null && settings.longitude !== null;
}

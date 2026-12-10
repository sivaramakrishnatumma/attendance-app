import "server-only";
import { db, schema } from "@/lib/db";

export type AuditActor =
  | { type: "employee"; id: string }
  | { type: "admin"; id: string }
  | { type: "system"; id?: undefined };

/** Writes one row to the insert-only audit log. Never throws: a logging failure must not block the action. */
export async function audit(entry: {
  actor: AuditActor;
  action: string;
  targetType?: string;
  targetId?: string;
  details?: Record<string, unknown>;
  ip?: string | null;
}): Promise<void> {
  try {
    await db()
      .insert(schema.auditLog)
      .values({
        actorType: entry.actor.type,
        actorId: entry.actor.id ?? null,
        action: entry.action,
        targetType: entry.targetType ?? null,
        targetId: entry.targetId ?? null,
        details: entry.details ?? null,
        ip: entry.ip ?? null,
      });
  } catch (error) {
    console.error("audit log write failed", entry.action, error);
  }
}

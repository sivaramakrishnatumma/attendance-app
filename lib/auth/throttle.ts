import "server-only";
import { and, eq, gt, inArray, max, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";

const { authThrottle } = schema;

/** How many failures each kind of key may have in the window before it is paused. */
export const LIMITS = {
  // One account: 5 wrong passwords in 15 minutes pauses that account for 15 minutes.
  account: 5,
  // One network address: higher, because everyone in the office shares one public address.
  ip: 30,
} as const;
export const WINDOW_MINUTES = 15;
export const LOCK_MINUTES = 15;

export type ThrottleKey = { key: string; limit: number };

export const accountKey = (kind: "employee" | "admin", id: string): ThrottleKey => ({
  key: `${kind}:${id.trim().toLowerCase()}`,
  limit: LIMITS.account,
});
export const ipKey = (ip: string): ThrottleKey => ({ key: `ip:${ip}`, limit: LIMITS.ip });

/** When the latest active pause on any of the keys ends, or null when none is paused. */
export async function lockedUntil(keys: ThrottleKey[]): Promise<Date | null> {
  const [row] = await db()
    .select({ until: max(authThrottle.lockedUntil) })
    .from(authThrottle)
    .where(
      and(
        inArray(
          authThrottle.key,
          keys.map((k) => k.key),
        ),
        gt(authThrottle.lockedUntil, sql`now()`),
      ),
    );
  return row?.until ? new Date(row.until) : null;
}

/** Counts one failure against each key; pauses a key that reaches its limit. */
export async function recordFailure(keys: ThrottleKey[]): Promise<void> {
  const window = sql.raw(`interval '${WINDOW_MINUTES} minutes'`);
  const lock = sql.raw(`interval '${LOCK_MINUTES} minutes'`);
  for (const { key, limit } of keys) {
    // A window older than WINDOW_MINUTES starts again from 1.
    const stale = sql`${authThrottle.windowStartedAt} < now() - ${window}`;
    const next = sql`case when ${stale} then 1 else ${authThrottle.failures} + 1 end`;
    await db()
      .insert(authThrottle)
      .values({ key, failures: 1 })
      .onConflictDoUpdate({
        target: authThrottle.key,
        set: {
          failures: next,
          windowStartedAt: sql`case when ${stale} then now() else ${authThrottle.windowStartedAt} end`,
          lockedUntil: sql`case when ${next} >= ${limit} then now() + ${lock} else ${authThrottle.lockedUntil} end`,
        },
      });
  }
}

/** A successful sign-in clears that account's failures. */
export async function clearFailures(key: ThrottleKey): Promise<void> {
  await db().delete(authThrottle).where(eq(authThrottle.key, key.key));
}

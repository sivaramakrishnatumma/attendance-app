import "server-only";
import { and, eq, gt, isNull, ne, sql } from "drizzle-orm";
import { cookies } from "next/headers";
import { db, schema } from "@/lib/db";
import { isProduction } from "@/lib/env";
import { hashToken, newToken } from "./tokens";

const { sessions, employees } = schema;

export type Subject = "employee" | "admin";

export const COOKIE = { employee: "att_session", admin: "att_admin" } as const;
const LIFETIME_SECONDS = { employee: 30 * 24 * 3600, admin: 12 * 3600 } as const;

/** Starts a session and sets its cookie. Call only from a Route Handler or Server Function. */
export async function startSession(subject: Subject, employeeId: string | null): Promise<string> {
  const token = newToken();
  const expiresAt = new Date(Date.now() + LIFETIME_SECONDS[subject] * 1000);
  const [row] = await db()
    .insert(sessions)
    .values({ tokenHash: hashToken(token), subject, employeeId, expiresAt })
    .returning({ id: sessions.id });
  (await cookies()).set(COOKIE[subject], token, {
    httpOnly: true,
    secure: isProduction,
    sameSite: "lax",
    path: "/",
    maxAge: LIFETIME_SECONDS[subject],
  });
  return row!.id;
}

async function currentToken(subject: Subject): Promise<string | null> {
  return (await cookies()).get(COOKIE[subject])?.value ?? null;
}

export type EmployeeSession = {
  sessionId: string;
  employee: {
    id: string;
    employeeCode: string;
    name: string;
    mustChangePassword: boolean;
  };
};

/** The signed-in, active employee for this request, or null. */
export async function readEmployeeSession(): Promise<EmployeeSession | null> {
  const token = await currentToken("employee");
  if (!token) return null;
  const [row] = await db()
    .select({
      sessionId: sessions.id,
      id: employees.id,
      employeeCode: employees.employeeCode,
      name: employees.name,
      mustChangePassword: employees.mustChangePassword,
    })
    .from(sessions)
    .innerJoin(employees, eq(employees.id, sessions.employeeId))
    .where(
      and(
        eq(sessions.tokenHash, hashToken(token)),
        eq(sessions.subject, "employee"),
        isNull(sessions.revokedAt),
        gt(sessions.expiresAt, sql`now()`),
        eq(employees.isActive, true),
      ),
    )
    .limit(1);
  if (!row) return null;
  const { sessionId, ...employee } = row;
  return { sessionId, employee };
}

/** The admin session id for this request, or null. */
export async function readAdminSession(): Promise<{ sessionId: string } | null> {
  const token = await currentToken("admin");
  if (!token) return null;
  const [row] = await db()
    .select({ sessionId: sessions.id })
    .from(sessions)
    .where(
      and(
        eq(sessions.tokenHash, hashToken(token)),
        eq(sessions.subject, "admin"),
        isNull(sessions.revokedAt),
        gt(sessions.expiresAt, sql`now()`),
      ),
    )
    .limit(1);
  return row ?? null;
}

/** Ends this request's session of the given kind and clears its cookie. */
export async function endSession(subject: Subject): Promise<void> {
  const token = await currentToken(subject);
  if (token) {
    await db()
      .update(sessions)
      .set({ revokedAt: sql`now()` })
      .where(and(eq(sessions.tokenHash, hashToken(token)), isNull(sessions.revokedAt)));
  }
  (await cookies()).delete(COOKIE[subject]);
}

/** Ends every session of an employee, optionally keeping one (used after a password change). */
export async function endEmployeeSessions(employeeId: string, keepSessionId?: string): Promise<void> {
  await db()
    .update(sessions)
    .set({ revokedAt: sql`now()` })
    .where(
      and(
        eq(sessions.employeeId, employeeId),
        isNull(sessions.revokedAt),
        keepSessionId ? ne(sessions.id, keepSessionId) : undefined,
      ),
    );
}

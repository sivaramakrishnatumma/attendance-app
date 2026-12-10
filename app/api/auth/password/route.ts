import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { audit } from "@/lib/audit";
import { employeeApi } from "@/lib/auth/guards";
import { hashPassword, passwordProblem, verifyPassword } from "@/lib/auth/password";
import { endEmployeeSessions } from "@/lib/auth/session";
import { db, schema } from "@/lib/db";
import { clientIp, fail, ok, readBody } from "@/lib/http";

const Body = z.object({
  newPassword: z.string().max(200),
  // Needed only when the employee is not changing a temporary password.
  currentPassword: z.string().max(200).optional(),
});

export async function POST(request: Request) {
  const { session, error } = await employeeApi(request, { allowTemporaryPassword: true });
  if (error) return error;
  const parsed = await readBody(request, Body);
  if (parsed.error) return parsed.error;
  const { newPassword, currentPassword } = parsed.data;

  const { employees } = schema;
  const [employee] = await db()
    .select({ passwordHash: employees.passwordHash, mustChange: employees.mustChangePassword })
    .from(employees)
    .where(eq(employees.id, session.employee.id));
  if (!employee) return fail(401, "signed_out", "Please sign in again.");

  if (!employee.mustChange) {
    if (!currentPassword || !(await verifyPassword(employee.passwordHash, currentPassword))) {
      return fail(400, "wrong_current", "Your current password is incorrect.");
    }
  }

  const problem = passwordProblem(newPassword);
  if (problem) return fail(400, "weak_password", problem);
  if (await verifyPassword(employee.passwordHash, newPassword)) {
    return fail(400, "same_password", "Choose a password different from your current one.");
  }

  await db()
    .update(employees)
    .set({
      passwordHash: await hashPassword(newPassword),
      mustChangePassword: false,
      updatedAt: sql`now()`,
    })
    .where(eq(employees.id, session.employee.id));

  // Sign out every other device; this one stays signed in.
  await endEmployeeSessions(session.employee.id, session.sessionId);
  await audit({
    actor: { type: "employee", id: session.employee.id },
    action: "employee.password_changed",
    ip: clientIp(request),
  });
  return ok({ next: "/" });
}

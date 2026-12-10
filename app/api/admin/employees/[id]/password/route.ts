import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { audit } from "@/lib/audit";
import { adminApi } from "@/lib/auth/guards";
import { hashPassword } from "@/lib/auth/password";
import { endEmployeeSessions } from "@/lib/auth/session";
import { clearFailures, accountKey } from "@/lib/auth/throttle";
import { db, schema } from "@/lib/db";
import { getEmployee } from "@/lib/employees";
import { env } from "@/lib/env";
import { clientIp, fail, ok, readBody } from "@/lib/http";
import { temporaryPassword } from "@/lib/validation";

const Body = z.object({ temporaryPassword });

/** Reset to a new temporary password: signs the employee out and makes them choose a new one. */
export async function POST(request: Request, ctx: RouteContext<"/api/admin/employees/[id]/password">) {
  const { error } = await adminApi(request);
  if (error) return error;
  const { id } = await ctx.params;
  const employee = await getEmployee(id);
  if (!employee) return fail(404, "not_found", "This employee no longer exists.");
  const parsed = await readBody(request, Body);
  if (parsed.error) return parsed.error;

  await db()
    .update(schema.employees)
    .set({
      passwordHash: await hashPassword(parsed.data.temporaryPassword),
      mustChangePassword: true,
      updatedAt: sql`now()`,
    })
    .where(eq(schema.employees.id, id));
  await endEmployeeSessions(id);
  // A reset also lifts any sign-in pause on this account.
  await clearFailures(accountKey("employee", employee.employeeCode));

  await audit({
    actor: { type: "admin", id: env().ADMIN_USERNAME },
    action: "employee.password_reset",
    targetType: "employee",
    targetId: id,
    details: { employeeCode: employee.employeeCode },
    ip: clientIp(request),
  });
  return ok({});
}

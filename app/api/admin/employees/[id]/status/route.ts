import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { audit } from "@/lib/audit";
import { adminApi } from "@/lib/auth/guards";
import { endEmployeeSessions } from "@/lib/auth/session";
import { db, schema } from "@/lib/db";
import { getEmployee } from "@/lib/employees";
import { env } from "@/lib/env";
import { clientIp, fail, ok, readBody } from "@/lib/http";

const Body = z.object({ active: z.boolean() });

/** Deactivate (signs the employee out everywhere, stops check-ins) or reactivate. History is kept. */
export async function POST(request: Request, ctx: RouteContext<"/api/admin/employees/[id]/status">) {
  const { error } = await adminApi(request);
  if (error) return error;
  const { id } = await ctx.params;
  const employee = await getEmployee(id);
  if (!employee) return fail(404, "not_found", "This employee no longer exists.");
  const parsed = await readBody(request, Body);
  if (parsed.error) return parsed.error;
  const { active } = parsed.data;
  if (employee.isActive === active) return ok({ active });

  await db()
    .update(schema.employees)
    .set({
      isActive: active,
      deactivatedAt: active ? null : sql`now()`,
      updatedAt: sql`now()`,
    })
    .where(eq(schema.employees.id, id));
  if (!active) await endEmployeeSessions(id);

  await audit({
    actor: { type: "admin", id: env().ADMIN_USERNAME },
    action: active ? "employee.activated" : "employee.deactivated",
    targetType: "employee",
    targetId: id,
    details: { employeeCode: employee.employeeCode },
    ip: clientIp(request),
  });
  return ok({ active });
}

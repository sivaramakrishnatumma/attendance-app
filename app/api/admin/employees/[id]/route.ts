import { eq, sql } from "drizzle-orm";
import { audit } from "@/lib/audit";
import { adminApi } from "@/lib/auth/guards";
import { db, schema } from "@/lib/db";
import { duplicateMessage, getEmployee } from "@/lib/employees";
import { env } from "@/lib/env";
import { clientIp, fail, ok, readBody } from "@/lib/http";
import { employeeFields } from "@/lib/validation";

/** Edit an employee's details. */
export async function PATCH(request: Request, ctx: RouteContext<"/api/admin/employees/[id]">) {
  const { error } = await adminApi(request);
  if (error) return error;
  const { id } = await ctx.params;
  const before = await getEmployee(id);
  if (!before) return fail(404, "not_found", "This employee no longer exists.");

  const parsed = await readBody(request, employeeFields);
  if (parsed.error) return parsed.error;
  const after = parsed.data;

  const changed = (Object.keys(after) as (keyof typeof after)[]).filter((key) => before[key] !== after[key]);
  if (changed.length === 0) return ok({ id });

  try {
    await db()
      .update(schema.employees)
      .set({ ...after, updatedAt: sql`now()` })
      .where(eq(schema.employees.id, id));
  } catch (e) {
    const message = duplicateMessage(e);
    if (message) return fail(409, "duplicate", message);
    throw e;
  }

  await audit({
    actor: { type: "admin", id: env().ADMIN_USERNAME },
    action: "employee.updated",
    targetType: "employee",
    targetId: id,
    details: Object.fromEntries(changed.map((key) => [key, { from: before[key], to: after[key] }])),
    ip: clientIp(request),
  });
  return ok({ id });
}

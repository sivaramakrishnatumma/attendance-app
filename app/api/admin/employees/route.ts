import { audit } from "@/lib/audit";
import { adminApi } from "@/lib/auth/guards";
import { hashPassword } from "@/lib/auth/password";
import { db, schema } from "@/lib/db";
import { duplicateMessage } from "@/lib/employees";
import { env } from "@/lib/env";
import { clientIp, fail, ok, readBody } from "@/lib/http";
import { newEmployee } from "@/lib/validation";

/** Add an employee with a temporary password they must change at first sign-in. */
export async function POST(request: Request) {
  const { error } = await adminApi(request);
  if (error) return error;
  const parsed = await readBody(request, newEmployee);
  if (parsed.error) return parsed.error;
  const { temporaryPassword, ...fields } = parsed.data;

  try {
    const [created] = await db()
      .insert(schema.employees)
      .values({ ...fields, passwordHash: await hashPassword(temporaryPassword), mustChangePassword: true })
      .returning({ id: schema.employees.id });
    await audit({
      actor: { type: "admin", id: env().ADMIN_USERNAME },
      action: "employee.created",
      targetType: "employee",
      targetId: created!.id,
      details: { employeeCode: fields.employeeCode, name: fields.name, email: fields.email, mobile: fields.mobile },
      ip: clientIp(request),
    });
    return ok({ id: created!.id });
  } catch (e) {
    const message = duplicateMessage(e);
    if (message) return fail(409, "duplicate", message);
    throw e;
  }
}

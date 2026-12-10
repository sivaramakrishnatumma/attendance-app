import { sql } from "drizzle-orm";
import { z } from "zod";
import { audit } from "@/lib/audit";
import { verifyAgainstDummy, verifyPassword } from "@/lib/auth/password";
import { startSession } from "@/lib/auth/session";
import { accountKey, clearFailures, ipKey, lockedUntil, recordFailure } from "@/lib/auth/throttle";
import { db, schema } from "@/lib/db";
import { clientIp, fail, isSameOrigin, ok, readBody } from "@/lib/http";

const Body = z.object({
  email: z.string("Enter your email address.").trim().toLowerCase().min(1, "Enter your email address.").max(254),
  password: z.string("Enter your password.").min(1, "Enter your password.").max(200),
});

const WRONG = "Email or password is incorrect.";

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return fail(403, "forbidden", "This request was refused.");
  const { data, error } = await readBody(request, Body);
  if (error) return error;

  const ip = clientIp(request);
  const keys = [accountKey("employee", data.email), ipKey(ip)];
  const until = await lockedUntil(keys);
  if (until) {
    return fail(429, "paused", "Too many wrong attempts. Try again in 15 minutes.", {
      retryAt: until.toISOString(),
    });
  }

  const { employees } = schema;
  const [employee] = await db()
    .select()
    .from(employees)
    .where(sql`lower(${employees.email}) = ${data.email}`)
    .limit(1);

  const passwordOk = employee
    ? await verifyPassword(employee.passwordHash, data.password)
    : await verifyAgainstDummy(data.password);

  if (!employee || !passwordOk) {
    await recordFailure(keys);
    await audit({
      actor: { type: "system" },
      action: "employee.sign_in_failed",
      targetType: "employee",
      targetId: employee?.id,
      details: { email: data.email },
      ip,
    });
    return fail(401, "wrong_credentials", WRONG);
  }

  if (!employee.isActive) {
    await audit({
      actor: { type: "employee", id: employee.id },
      action: "employee.sign_in_inactive",
      ip,
    });
    return fail(403, "inactive", "Your account is inactive. Ask your administrator.");
  }

  await clearFailures(keys[0]!);
  await startSession("employee", employee.id);
  await audit({ actor: { type: "employee", id: employee.id }, action: "employee.signed_in", ip });

  return ok({ next: employee.mustChangePassword ? "/set-password" : "/" });
}

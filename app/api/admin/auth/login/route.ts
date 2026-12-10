import { z } from "zod";
import { audit } from "@/lib/audit";
import { adminCredentialsMatch } from "@/lib/auth/admin-credentials";
import { startSession } from "@/lib/auth/session";
import { accountKey, clearFailures, ipKey, lockedUntil, recordFailure } from "@/lib/auth/throttle";
import { env } from "@/lib/env";
import { clientIp, fail, isSameOrigin, ok, readBody } from "@/lib/http";

const Body = z.object({
  username: z.string().trim().min(1, "Enter the username.").max(100),
  password: z.string().min(1, "Enter the password.").max(200),
});

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return fail(403, "forbidden", "This request was refused.");
  const { data, error } = await readBody(request, Body);
  if (error) return error;

  const ip = clientIp(request);
  // Pause by the real admin account name, whatever username was typed, plus by address.
  const keys = [accountKey("admin", env().ADMIN_USERNAME), ipKey(ip)];
  const until = await lockedUntil(keys);
  if (until) {
    return fail(429, "paused", "Too many wrong attempts. Sign-in is paused for 15 minutes.", {
      retryAt: until.toISOString(),
    });
  }

  if (!(await adminCredentialsMatch(data.username, data.password))) {
    await recordFailure(keys);
    await audit({ actor: { type: "system" }, action: "admin.sign_in_failed", ip });
    return fail(401, "wrong_credentials", "Username or password is incorrect.");
  }

  await clearFailures(keys[0]!);
  await startSession("admin", null);
  await audit({ actor: { type: "admin", id: env().ADMIN_USERNAME }, action: "admin.signed_in", ip });
  return ok({ next: "/admin" });
}

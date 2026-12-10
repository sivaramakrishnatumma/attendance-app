import "server-only";
import { redirect } from "next/navigation";
import { fail, isSameOrigin } from "@/lib/http";
import { readAdminSession, readEmployeeSession, type EmployeeSession } from "./session";

// ---- For pages (Server Components). They redirect instead of returning. ----

/**
 * The signed-in employee, or a redirect to sign-in. An employee who still has a
 * temporary password is sent to set a new one first.
 */
export async function requireEmployeePage(
  options: { allowTemporaryPassword?: boolean } = {},
): Promise<EmployeeSession["employee"]> {
  const session = await readEmployeeSession();
  if (!session) redirect("/login");
  if (session.employee.mustChangePassword && !options.allowTemporaryPassword) {
    redirect("/set-password");
  }
  return session.employee;
}

export async function requireAdminPage(): Promise<void> {
  const session = await readAdminSession();
  if (!session) redirect("/admin/login");
}

// ---- For Route Handlers. They return either the session or an error Response. ----

type Guarded<T> = { session: T; error?: undefined } | { session?: undefined; error: Response };

/** Every state-changing API call goes through one of these. */
export async function employeeApi(
  request: Request,
  options: { allowTemporaryPassword?: boolean } = {},
): Promise<Guarded<EmployeeSession>> {
  if (request.method !== "GET" && !isSameOrigin(request)) {
    return { error: fail(403, "forbidden", "This request was refused.") };
  }
  const session = await readEmployeeSession();
  if (!session) return { error: fail(401, "signed_out", "Please sign in again.") };
  if (session.employee.mustChangePassword && !options.allowTemporaryPassword) {
    return { error: fail(403, "password_change_required", "Set a new password first.") };
  }
  return { session };
}

export async function adminApi(request: Request): Promise<Guarded<{ sessionId: string }>> {
  if (request.method !== "GET" && !isSameOrigin(request)) {
    return { error: fail(403, "forbidden", "This request was refused.") };
  }
  const session = await readAdminSession();
  if (!session) return { error: fail(401, "signed_out", "Please sign in again.") };
  return { session };
}

import { audit } from "@/lib/audit";
import { endSession, readEmployeeSession } from "@/lib/auth/session";
import { clientIp, fail, isSameOrigin, ok } from "@/lib/http";

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return fail(403, "forbidden", "This request was refused.");
  const session = await readEmployeeSession();
  await endSession("employee");
  if (session) {
    await audit({
      actor: { type: "employee", id: session.employee.id },
      action: "employee.signed_out",
      ip: clientIp(request),
    });
  }
  return ok({ next: "/login" });
}

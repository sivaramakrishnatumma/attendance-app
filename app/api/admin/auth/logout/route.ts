import { audit } from "@/lib/audit";
import { endSession, readAdminSession } from "@/lib/auth/session";
import { env } from "@/lib/env";
import { clientIp, fail, isSameOrigin, ok } from "@/lib/http";

export async function POST(request: Request) {
  if (!isSameOrigin(request)) return fail(403, "forbidden", "This request was refused.");
  const session = await readAdminSession();
  await endSession("admin");
  if (session) {
    await audit({
      actor: { type: "admin", id: env().ADMIN_USERNAME },
      action: "admin.signed_out",
      ip: clientIp(request),
    });
  }
  return ok({ next: "/admin/login" });
}

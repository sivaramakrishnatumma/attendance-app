import type { z } from "zod";

/** A JSON error the screens can show as-is. */
export function fail(status: number, code: string, message: string, extra?: Record<string, unknown>) {
  return Response.json({ ok: false, code, message, ...extra }, { status });
}

export function ok(data: Record<string, unknown> = {}) {
  return Response.json({ ok: true, ...data });
}

/** The caller's address as the hosting proxy reports it. */
export function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]!.trim();
  return request.headers.get("x-real-ip") ?? "unknown";
}

/**
 * True when a state-changing request comes from this site's own pages.
 * Browsers always send Origin on POST/PUT/PATCH/DELETE; a missing or foreign Origin is refused.
 */
export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

/** Parses a JSON body against a schema; returns the data or a 400 response. */
export async function readBody<T extends z.ZodType>(
  request: Request,
  schema: T,
): Promise<{ data: z.infer<T>; error?: undefined } | { data?: undefined; error: Response }> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return { error: fail(400, "bad_request", "The request could not be read.") };
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const message = parsed.error.issues[0]?.message ?? "Some fields are missing or invalid.";
    return { error: fail(400, "invalid", message) };
  }
  return { data: parsed.data };
}

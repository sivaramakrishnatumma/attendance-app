import { sql } from "drizzle-orm";
import { db } from "@/lib/db";

/** For the host's uptime check: 200 when the app can reach the database. */
export async function GET() {
  try {
    await db().execute(sql`select 1`);
    return Response.json({ ok: true }, { headers: { "cache-control": "no-store" } });
  } catch {
    return Response.json({ ok: false }, { status: 503, headers: { "cache-control": "no-store" } });
  }
}

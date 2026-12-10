import "server-only";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { env } from "@/lib/env";
import * as schema from "./schema";

type Db = ReturnType<typeof drizzle<typeof schema>>;

const globalForDb = globalThis as unknown as { __attendanceDb?: Db };

/** One shared connection pool per server process. */
export function db(): Db {
  if (!globalForDb.__attendanceDb) {
    // prepare: false is required by Supabase's transaction pooler.
    const client = postgres(env().DATABASE_URL, { prepare: false, max: 5 });
    globalForDb.__attendanceDb = drizzle(client, { schema });
  }
  return globalForDb.__attendanceDb;
}

export { schema };

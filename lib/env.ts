import "server-only";
import { z } from "zod";

const schema = z.object({
  DATABASE_URL: z.string().min(1, "DATABASE_URL is not set"),
  ADMIN_USERNAME: z.string().min(1, "ADMIN_USERNAME is not set"),
  ADMIN_PASSWORD_HASH_B64: z.string().min(1, "ADMIN_PASSWORD_HASH_B64 is not set"),
});

type Env = z.infer<typeof schema>;
let cached: Env | undefined;

/** Reads and validates server environment variables on first use. */
export function env(): Env {
  if (!cached) {
    const parsed = schema.safeParse(process.env);
    if (!parsed.success) {
      const problems = parsed.error.issues.map((i) => i.message).join("; ");
      throw new Error(`Server is not configured: ${problems}`);
    }
    cached = parsed.data;
  }
  return cached;
}

export const isProduction = process.env.NODE_ENV === "production";

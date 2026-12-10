import "server-only";
import { env } from "@/lib/env";
import { verifyAgainstDummy, verifyPassword } from "./password";
import { safeEqual } from "./tokens";

/** Checks the fixed admin account from the environment. */
export async function adminCredentialsMatch(username: string, password: string): Promise<boolean> {
  const { ADMIN_USERNAME, ADMIN_PASSWORD_HASH_B64 } = env();
  const hash = Buffer.from(ADMIN_PASSWORD_HASH_B64, "base64").toString("utf8");
  if (!safeEqual(username.trim(), ADMIN_USERNAME)) {
    return verifyAgainstDummy(password);
  }
  return verifyPassword(hash, password);
}

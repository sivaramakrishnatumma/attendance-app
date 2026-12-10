import { execSync } from "node:child_process";
import postgres from "postgres";

/** Wipes the test database and applies all migrations. */
export default async function globalSetup() {
  const url = process.env.TEST_DATABASE_URL!;
  const sql = postgres(url, { max: 1, onnotice: () => {} });
  await sql.unsafe(`drop schema if exists public cascade; drop schema if exists drizzle cascade; create schema public;`);
  await sql.end();
  execSync("npx tsx scripts/migrate.mts", {
    stdio: "inherit",
    env: { ...process.env, DATABASE_URL: url, DATABASE_URL_MIGRATIONS: url },
  });
}

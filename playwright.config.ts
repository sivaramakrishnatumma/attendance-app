// End-to-end tests: a real browser against a production build and a real PostgreSQL database.
// Run with:  TEST_DATABASE_URL=postgres://... npm run test:e2e
// The test database is wiped and rebuilt at the start. Never point it at the real database.
import { hashSync } from "@node-rs/argon2";
import { defineConfig, devices } from "@playwright/test";
import { ADMIN } from "./tests/e2e/credentials";

const databaseUrl = process.env.TEST_DATABASE_URL;
if (!databaseUrl) throw new Error("Set TEST_DATABASE_URL to an empty test database (it will be wiped).");

const adminHash = Buffer.from(
  hashSync(ADMIN.password, { algorithm: 2, memoryCost: 19456, timeCost: 2, parallelism: 1 }),
).toString("base64");

const PORT = Number(process.env.E2E_PORT ?? 3200);

export default defineConfig({
  testDir: "./tests/e2e",
  globalSetup: "./tests/e2e/global-setup.ts",
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  timeout: 60_000,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
    launchOptions: process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {},
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: `npx next start -p ${PORT}`,
    url: `http://localhost:${PORT}/api/health`,
    reuseExistingServer: false,
    timeout: 120_000,
    env: {
      DATABASE_URL: databaseUrl,
      ADMIN_USERNAME: ADMIN.username,
      ADMIN_PASSWORD_HASH_B64: adminHash,
    },
  },
});

import { expect, type Browser, type BrowserContext, type Page } from "@playwright/test";
import postgres from "postgres";
import { ADMIN } from "./credentials";

export const OFFICE = { lat: 12.971599, lng: 77.594566 };
/** A point `metres` north of the office (1° latitude ≈ 111.2 km). */
export const north = (metres: number) => ({ latitude: OFFICE.lat + metres / 111_195, longitude: OFFICE.lng });

let client: postgres.Sql | undefined;
export function sql() {
  client ??= postgres(process.env.TEST_DATABASE_URL!, { max: 2, onnotice: () => {} });
  return client;
}

export async function adminPage(browser: Browser): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await page.goto("/admin/login");
  await page.fill("#username", ADMIN.username);
  await page.fill("#password", ADMIN.password);
  await page.click("button[type=submit]");
  await page.waitForURL("**/admin");
  return page;
}

/** A phone-sized browser with location permission, standing `metres` from the office. */
export async function phone(browser: Browser, metres = 30, accuracy = 12): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    geolocation: { ...north(metres), accuracy },
    permissions: ["geolocation"],
  });
  return { context, page: await context.newPage() };
}

export async function signIn(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.fill("#email", email);
  await page.fill("#password", password);
  await page.click("button[type=submit]");
}

export async function addEmployee(admin: Page, name: string, email: string): Promise<string> {
  await admin.goto("/admin/employees/new");
  await admin.fill("#name", name);
  await admin.fill("#email", email);
  await admin.fill("#mobile", "+91 98765 43210");
  const temporary = await admin.inputValue("#temporaryPassword");
  await admin.click("button[type=submit]");
  await admin.waitForURL("**/admin/employees");
  await expect(admin.getByRole("link", { name })).toBeVisible();
  return temporary;
}

/** Signs in with the temporary password, sets a new one, registers the phone. */
export async function onboard(page: Page, email: string, temporary: string, newPassword: string, phoneName: string) {
  await signIn(page, email, temporary);
  await page.waitForURL("**/set-password");
  await page.fill("#newPassword", newPassword);
  await page.fill("#confirmPassword", newPassword);
  await page.click("button[type=submit]");
  await page.waitForURL("**/register-device");
  await page.fill("#deviceName", phoneName);
  await page.check("#consent");
  await page.click("button[type=submit]");
  await expect(page.getByText("Waiting for admin approval")).toBeVisible();
}

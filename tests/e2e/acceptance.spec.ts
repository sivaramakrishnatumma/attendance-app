// The MVP acceptance criteria, walked through as one story in a real browser.
// Numbers in test names refer to the criteria in the requirements (criterion 9 as amended:
// check-out uses the same office area as check-in).
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { addEmployee, adminPage, north, onboard, phone, signIn, sql } from "./helpers";

test.describe.configure({ mode: "serial" });

let admin: Page;
let priya: { context: BrowserContext; page: Page };
let priyaTemp = "";

test.beforeAll(async ({ browser }) => {
  admin = await adminPage(browser);
});

test("1 · admin signs in and manages employees", async () => {
  priyaTemp = await addEmployee(admin, "Priya Sharma", "Priya@Example.com");
  await addEmployee(admin, "Ravi Kumar", "ravi@example.com");

  // Duplicate email, in another case, is refused.
  await admin.goto("/admin/employees/new");
  await admin.fill("#name", "Someone Else");
  await admin.fill("#email", "PRIYA@example.com");
  await admin.fill("#mobile", "+91 98765 00000");
  await admin.click("button[type=submit]");
  await expect(admin.getByText("Another employee already uses this email address.")).toBeVisible();

  // Edit, deactivate and reactivate.
  await admin.goto("/admin/employees");
  await admin.getByRole("link", { name: "Ravi Kumar" }).click();
  await admin.fill("#mobile", "+91 90000 11111");
  await admin.getByRole("button", { name: "Save changes" }).click();
  await expect.poll(async () => (await sql()`select mobile from employees where lower(email)='ravi@example.com'`)[0]?.mobile).toBe("+91 90000 11111");
  admin.once("dialog", (d) => d.accept());
  const raviActive = async () => (await sql()`select is_active from employees where lower(email)='ravi@example.com'`)[0]?.is_active;
  await admin.getByRole("button", { name: "Deactivate", exact: true }).click();
  await expect.poll(raviActive).toBe(false);
  await admin.getByRole("button", { name: "Activate", exact: true }).click();
  await expect.poll(raviActive).toBe(true);
});

test("2 · admin sets the office location and area", async () => {
  await admin.goto("/admin/settings");
  await admin.fill("#latitude", "12.971599");
  await admin.fill("#longitude", "77.594566");
  await admin.fill("#radiusM", "150");
  await admin.fill("#maxAccuracyM", "50");
  // Make every day a working day so the test passes on any weekday.
  for (const day of ["Sat", "Sun"]) {
    const box = admin.getByRole("checkbox", { name: day });
    if (await box.isChecked()) await box.uncheck();
  }
  await admin.getByRole("button", { name: "Save changes" }).click();
  await expect(admin.getByText("Settings saved")).toBeVisible();
  const [row] = await sql()`select latitude, radius_m, weekly_offs from office_settings`;
  expect(row).toMatchObject({ latitude: 12.971599, radius_m: 150, weekly_offs: [] });
});

test("3 + 4 · employee signs in, sets a password and registers a phone", async ({ browser }) => {
  priya = await phone(browser, 30);
  await onboard(priya.page, "priya@example.com", priyaTemp, "priya-own-password-1", "Priya's Pixel");
});

test("5 · admin approves (and can reject) phone registrations", async ({ browser }) => {
  // Ravi registers a phone too; it gets rejected.
  const ravi = await phone(browser, 30);
  await sql()`update employees set password_hash = (select password_hash from employees where lower(email)='priya@example.com'), must_change_password = false where lower(email)='ravi@example.com'`;
  await signIn(ravi.page, "ravi@example.com", "priya-own-password-1");
  await ravi.page.waitForURL("**/register-device");
  await ravi.page.fill("#deviceName", "Ravi's phone");
  await ravi.page.check("#consent");
  await ravi.page.click("button[type=submit]");
  await expect(ravi.page.getByText("Waiting for admin approval")).toBeVisible();

  await admin.goto("/admin/devices");
  await expect(admin.getByText("Waiting for approval (2)")).toBeVisible();
  await admin.locator("article", { hasText: "Ravi Kumar" }).getByRole("button", { name: "Reject" }).click();
  await expect(admin.getByText("Waiting for approval (1)")).toBeVisible();
  await admin.locator("article", { hasText: "Priya Sharma" }).getByRole("button", { name: "Approve" }).click();
  await expect(admin.getByText("Waiting for approval (0)")).toBeVisible();

  await ravi.page.reload();
  await expect(ravi.page.getByText("Your last request was not approved")).toBeVisible();
  await ravi.context.close();
});

test("6 · only an approved phone can record attendance", async ({ browser, request }) => {
  // Priya's account from a second browser that has no device key: sent to registration, no Check in.
  const other = await phone(browser, 30);
  await signIn(other.page, "priya@example.com", "priya-own-password-1");
  await other.page.waitForURL("**/register-device");
  await expect(other.page.getByText("You already have an approved phone")).toBeVisible();
  await other.context.close();
  // And the API refuses a challenge without a session or for a device that isn't hers.
  const res = await request.post("/api/attendance/challenge", {
    headers: { origin: "http://localhost:3200" },
    data: { action: "check_in", deviceId: "00000000-0000-4000-8000-000000000000" },
  });
  expect(res.status()).toBe(401);
});

test("7 · check-in works only inside the office area", async () => {
  const page = priya.page;
  // Approved by the admin while this screen waited.
  await page.getByRole("button", { name: "Check approval status" }).click();
  await priya.context.setGeolocation({ ...north(420), accuracy: 12 });
  await page.getByRole("button", { name: /^Check in/ }).click();
  await expect(page.getByText("You're outside the office area")).toBeVisible();
  await expect(page.getByText("This attempt was recorded")).toBeVisible();

  await priya.context.setGeolocation({ ...north(40), accuracy: 12 });
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByText("Present · Checked in")).toBeVisible();
});

test("8 · GPS accuracy is checked", async ({ browser }) => {
  // A fresh browser for Ravi after approval, with poor accuracy.
  const [ravi] = await sql()`select id from employees where lower(email)='ravi@example.com'`;
  const ctx = await phone(browser, 20, 200);
  await signIn(ctx.page, "ravi@example.com", "priya-own-password-1");
  await ctx.page.waitForURL("**/register-device");
  await ctx.page.fill("#deviceName", "Ravi's new phone");
  await ctx.page.check("#consent");
  await ctx.page.click("button[type=submit]");
  await expect(ctx.page.getByText("Waiting for admin approval")).toBeVisible();
  await sql()`update devices set status='active', decided_at=now() where employee_id=${ravi!.id} and status='pending'`;
  await ctx.page.getByRole("button", { name: "Check approval status" }).click();
  await ctx.page.getByRole("button", { name: /^Check in/ }).click();
  await expect(ctx.page.getByText("GPS signal too weak")).toBeVisible();
  await ctx.context.close();
});

test("9 · check-out also requires the office area", async () => {
  const page = priya.page;
  await priya.context.setGeolocation({ ...north(1500), accuracy: 15 });
  await page.getByRole("button", { name: /^Check out/ }).click();
  await expect(page.getByText("You're outside the office area")).toBeVisible();
  await priya.context.setGeolocation({ ...north(20), accuracy: 10 });
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByText("Present · Checked out")).toBeVisible();
});

test("10 + 11 · no duplicates, and times come from the server", async () => {
  const rows = await sql()`
    select a.check_in_at, a.check_out_at, a.created_at, a.worked_minutes
    from attendance a join employees e on e.id = a.employee_id where lower(e.email) = 'priya@example.com'`;
  expect(rows).toHaveLength(1);
  // The check-in time is the database clock at insert, not a value the phone sent.
  const [now] = await sql()`select now() as t`;
  expect(Math.abs(new Date(rows[0]!.check_in_at).getTime() - new Date(rows[0]!.created_at).getTime())).toBeLessThan(1000);
  expect(new Date(rows[0]!.check_out_at).getTime()).toBeLessThanOrEqual(new Date(now!.t).getTime());
  // With nothing left to do today, there is no Check in / Check out button.
  await priya.page.reload();
  await expect(priya.page.getByRole("button", { name: /^Check (in|out)/ })).toHaveCount(0);
  await expect(priya.page.getByText("You're done for today.")).toBeVisible();
});

test("12 · employee sees their own history", async () => {
  await priya.page.getByRole("link", { name: "History" }).click();
  await expect(priya.page.getByRole("heading", { name: "My history" })).toBeVisible();
  await expect(priya.page.getByText("Present").first()).toBeVisible();
});

test("13 + 15 · admin sees everyone's attendance, filters and exports", async () => {
  await admin.goto("/admin");
  await expect(admin.getByText("Today's attendance")).toBeVisible();
  await expect(admin.locator("tr", { hasText: "Priya Sharma" })).toContainText("Present");
  await admin.goto("/admin/attendance");
  await expect(admin.getByText(/working day/)).toBeVisible();
  await admin.selectOption("#employee", { label: "Priya Sharma" });
  await admin.getByRole("button", { name: "Show" }).click();
  await admin.waitForURL(/employee=/);
  const download = admin.waitForEvent("download");
  await admin.getByRole("link", { name: "Export CSV" }).click();
  const file = await (await download).path();
  const { readFileSync } = await import("node:fs");
  const csv = readFileSync(file!, "utf8");
  expect(csv).toContain("Date,Employee,Email,Check-in");
  expect(csv).toContain("Priya Sharma");
});

test("14 · admin corrects a record, with a reason, and keeps history", async () => {
  await admin.goto("/admin/attendance");
  await admin.locator("tr", { hasText: "Ravi Kumar" }).getByRole("link", { name: /Correct|View/ }).first().click();
  await expect(admin.locator("form[aria-label^='Correct']")).toBeVisible();
  // Times earlier than now (office time), so the test passes at any hour.
  const nowHm = new Date().toLocaleTimeString("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", hour12: false });
  const [h, m] = nowHm.split(":").map(Number);
  const earlier = (mins: number) => {
    const total = Math.max(0, h! * 60 + m! - mins);
    return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
  };
  await admin.fill("#c-in", earlier(2));
  await admin.fill("#c-out", earlier(1));
  await admin.getByRole("button", { name: "Save correction" }).click();
  await expect(admin.getByText("Give a reason")).toBeVisible();
  await admin.fill("#c-reason", "Phone GPS failed; verified at reception");
  await admin.getByRole("button", { name: "Save correction" }).click();
  await expect(admin.getByText("Phone GPS failed; verified at reception")).toBeVisible();
  await expect(admin.getByText("Present · corrected")).toBeVisible();
});

test("16 · important activity is in the audit log", async () => {
  const rows = await sql()`select distinct action from audit_log`;
  const actions = rows.map((r) => r.action as string);
  for (const expected of [
    "employee.created",
    "employee.updated",
    "employee.deactivated",
    "employee.activated",
    "settings.updated",
    "employee.password_changed",
    "device.registered",
    "device.approved",
    "device.rejected",
    "attendance.checked_in",
    "attendance.checked_out",
    "attendance.corrected",
    "attendance.exported",
  ]) {
    expect(actions, expected).toContain(expected);
  }
  const attempts = await sql()`select reason_code from attendance_attempts`;
  expect(attempts.map((a) => a.reason_code)).toEqual(expect.arrayContaining(["outside_area", "low_accuracy"]));
});

test("installable app: manifest, icons and service worker", async ({ request }) => {
  const manifest = await (await request.get("/manifest.webmanifest")).json();
  expect(manifest).toMatchObject({ display: "standalone", start_url: "/" });
  for (const icon of manifest.icons) expect((await request.get(icon.src)).status()).toBe(200);
  const sw = await request.get("/sw.js");
  expect(sw.status()).toBe(200);
  expect(sw.headers()["cache-control"]).toContain("no-cache");
});

test.afterAll(async () => {
  await sql().end();
});

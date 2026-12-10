import { describe, expect, it } from "vitest";
import { duplicateMessage, isUuid } from "@/lib/employees";
import { employeeFields, generateTemporaryPassword, newEmployee, officeSettingsInput } from "@/lib/validation";

const good = { name: "Neha Kulkarni", email: "neha@example.in", mobile: "+91 98765 43210" };

describe("employee fields", () => {
  it("accepts a normal employee, trims spaces and lower-cases the email", () => {
    const r = employeeFields.safeParse({ ...good, name: "  Neha Kulkarni  ", email: " Neha@Example.IN " });
    expect(r.success && r.data.name).toBe("Neha Kulkarni");
    expect(r.success && r.data.email).toBe("neha@example.in");
  });

  it("has no employee ID field", () => {
    expect(Object.keys(employeeFields.shape)).toEqual(["name", "email", "mobile"]);
  });

  it.each([
    ["email", "not-an-email", /valid email/],
    ["mobile", "12ab", /valid mobile/],
    ["name", "N", /full name/],
  ])("rejects a bad %s", (field, value, message) => {
    const r = employeeFields.safeParse({ ...good, [field]: value });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.message).toMatch(message);
  });

  it("requires a 10+ character temporary password for a new employee", () => {
    expect(newEmployee.safeParse({ ...good, temporaryPassword: "short" }).success).toBe(false);
    expect(newEmployee.safeParse({ ...good, temporaryPassword: "long-enough-1" }).success).toBe(true);
  });
});

describe("generated temporary passwords", () => {
  it("are 14 characters, readable and different each time", () => {
    const a = generateTemporaryPassword();
    expect(a).toMatch(/^[a-zA-Z2-9]{4}-[a-zA-Z2-9]{4}-[a-zA-Z2-9]{4}$/);
    expect(a).not.toMatch(/[0O1lI]/);
    expect(generateTemporaryPassword()).not.toEqual(a);
  });
});

describe("office settings", () => {
  const base = {
    name: "Head Office",
    address: "Bengaluru",
    latitude: 12.971599,
    longitude: 77.594566,
    radiusM: 150,
    maxAccuracyM: 50,
    weeklyOffs: [6, 0, 6],
    timezone: "Asia/Kolkata",
    requireDeviceApproval: true,
  };

  it("accepts the defaults and tidies weekly offs", () => {
    const r = officeSettingsInput.safeParse(base);
    expect(r.success && r.data.weeklyOffs).toEqual([0, 6]);
  });

  it.each([
    ["latitude", 91],
    ["longitude", -181],
    ["radiusM", 5],
    ["maxAccuracyM", 2000],
    ["timezone", "Mars/Olympus"],
    ["weeklyOffs", [0, 1, 2, 3, 4, 5, 6]],
    ["latitude", Number.NaN],
  ])("rejects a bad %s", (field, value) => {
    expect(officeSettingsInput.safeParse({ ...base, [field]: value }).success).toBe(false);
  });
});

describe("helpers", () => {
  it("recognises ids", () => {
    expect(isUuid("3f2a9c1e-5b7d-4e8a-9c21-7d4e5f6a8b90")).toBe(true);
    expect(isUuid("../etc")).toBe(false);
  });

  it("explains duplicate employees", () => {
    const err = { cause: { code: "23505", constraint_name: "employees_email_unique" } };
    expect(duplicateMessage(err)).toMatch(/email/);
    expect(duplicateMessage({ code: "23505", constraint_name: "employees_email_unique" })).toMatch(/email/);
    expect(duplicateMessage(new Error("other"))).toBeNull();
  });
});

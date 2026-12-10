import { describe, expect, it } from "vitest";
import { hashPassword, passwordProblem, verifyAgainstDummy, verifyPassword } from "@/lib/auth/password";
import { hashToken, newToken, safeEqual } from "@/lib/auth/tokens";
import { accountKey, ipKey, LIMITS } from "@/lib/auth/throttle";
import { clientIp, isSameOrigin } from "@/lib/http";

describe("passwords", () => {
  it("hashes with Argon2id and verifies", async () => {
    const hash = await hashPassword("correct horse battery");
    expect(hash.startsWith("$argon2id$")).toBe(true);
    expect(await verifyPassword(hash, "correct horse battery")).toBe(true);
    expect(await verifyPassword(hash, "wrong password!")).toBe(false);
  });

  it("treats a malformed hash as a wrong password", async () => {
    expect(await verifyPassword("not-a-hash", "anything")).toBe(false);
  });

  it("dummy verification always fails", async () => {
    expect(await verifyAgainstDummy("anything")).toBe(false);
  });

  it("requires at least 10 characters", () => {
    expect(passwordProblem("short")).toMatch(/10 characters/);
    expect(passwordProblem("long enough!")).toBeNull();
  });
});

describe("tokens", () => {
  it("are random and only their hash is comparable", () => {
    const a = newToken();
    const b = newToken();
    expect(a).not.toEqual(b);
    expect(a.length).toBeGreaterThanOrEqual(43);
    expect(hashToken(a)).toMatch(/^[0-9a-f]{64}$/);
    expect(hashToken(a)).toEqual(hashToken(a));
  });

  it("compares strings safely", () => {
    expect(safeEqual("admin", "admin")).toBe(true);
    expect(safeEqual("admin", "Admin")).toBe(false);
    expect(safeEqual("admin", "admin2")).toBe(false);
  });
});

describe("throttle keys", () => {
  it("normalise the account and keep separate limits", () => {
    expect(accountKey("employee", " Priya@Example.com ").key).toBe("employee:priya@example.com");
    expect(accountKey("employee", "x").limit).toBe(LIMITS.account);
    expect(ipKey("1.2.3.4")).toEqual({ key: "ip:1.2.3.4", limit: LIMITS.ip });
    expect(LIMITS.account).toBe(5);
  });
});

describe("request helpers", () => {
  const req = (headers: Record<string, string>) =>
    new Request("https://app.example.com/api/x", { method: "POST", headers });

  it("accepts only same-origin state changes", () => {
    expect(isSameOrigin(req({ origin: "https://app.example.com", host: "app.example.com" }))).toBe(true);
    expect(isSameOrigin(req({ origin: "https://evil.example", host: "app.example.com" }))).toBe(false);
    expect(isSameOrigin(req({ host: "app.example.com" }))).toBe(false);
    expect(
      isSameOrigin(req({ origin: "https://app.example.com", host: "internal:3000", "x-forwarded-host": "app.example.com" })),
    ).toBe(true);
  });

  it("reads the first forwarded address", () => {
    expect(clientIp(req({ "x-forwarded-for": "203.0.113.9, 10.0.0.1" }))).toBe("203.0.113.9");
    expect(clientIp(req({}))).toBe("unknown");
  });
});

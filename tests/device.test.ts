import { describe, expect, it } from "vitest";
import { fromBase64Url, registerMessage, statusMessage, toBase64Url } from "@/lib/device/messages";
import { isFresh, publicJwk, verifySignature } from "@/lib/device/verify";

// Mirrors what the browser does: a non-extractable P-256 key, signing with SHA-256.
async function makePhone() {
  const pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, false, ["sign", "verify"]);
  const jwk = await crypto.subtle.exportKey("jwk", pair.publicKey);
  const sign = async (message: string) =>
    toBase64Url(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, pair.privateKey, new TextEncoder().encode(message)));
  return { pair, jwk, sign };
}

describe("device signatures", () => {
  it("verify a signature made by the phone's key", async () => {
    const phone = await makePhone();
    const message = registerMessage("emp-1", 1_700_000_000_000);
    const signature = await phone.sign(message);
    expect(signature).toMatch(/^[A-Za-z0-9_-]{86}$/);
    expect(await verifySignature(phone.jwk, message, signature)).toBe(true);
  });

  it("reject a changed message, another key, or garbage", async () => {
    const phone = await makePhone();
    const other = await makePhone();
    const signature = await phone.sign(statusMessage("device-1", 1000));
    expect(await verifySignature(phone.jwk, statusMessage("device-2", 1000), signature)).toBe(false);
    expect(await verifySignature(other.jwk, statusMessage("device-1", 1000), signature)).toBe(false);
    expect(await verifySignature(phone.jwk, statusMessage("device-1", 1000), "A".repeat(86))).toBe(false);
    expect(await verifySignature({ kty: "RSA" }, "x", signature)).toBe(false);
  });

  it("the private key cannot be exported", async () => {
    const phone = await makePhone();
    await expect(crypto.subtle.exportKey("jwk", phone.pair.privateKey)).rejects.toThrow();
  });

  it("keeps only the defining fields of a public key", async () => {
    const phone = await makePhone();
    const parsed = publicJwk.parse({ ...phone.jwk, key_ops: ["verify"], ext: true });
    expect(Object.keys(parsed).sort()).toEqual(["crv", "kty", "x", "y"]);
  });
});

describe("freshness", () => {
  it("allows one minute either way", () => {
    const now = 1_700_000_000_000;
    expect(isFresh(now - 59_000, now)).toBe(true);
    expect(isFresh(now + 59_000, now)).toBe(true);
    expect(isFresh(now - 61_000, now)).toBe(false);
  });
});

describe("base64url", () => {
  it("round-trips bytes", () => {
    const bytes = new Uint8Array([0, 1, 250, 251, 252, 253, 254, 255]);
    expect(Array.from(fromBase64Url(toBase64Url(bytes)))).toEqual(Array.from(bytes));
  });
});

import { canApply, describeBrowser } from "@/lib/devices";

describe("admin decisions", () => {
  it("allow only the right moves", () => {
    expect(canApply("approve", "pending")).toBe(true);
    expect(canApply("approve", "active")).toBe(false);
    expect(canApply("reject", "pending")).toBe(true);
    expect(canApply("revoke", "active")).toBe(true);
    expect(canApply("revoke", "pending")).toBe(false);
    expect(canApply("block", "pending")).toBe(true);
    expect(canApply("block", "active")).toBe(true);
    expect(canApply("block", "revoked")).toBe(false);
  });

  it("names browsers in plain words", () => {
    expect(describeBrowser("Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/130.0 Mobile Safari/537.36")).toBe("Chrome on Android");
    expect(describeBrowser("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1")).toBe("Safari on iOS");
    expect(describeBrowser(null)).toBe("Unknown browser");
  });
});

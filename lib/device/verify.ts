import { z } from "zod";
import { fromBase64Url, SIGNATURE_MAX_AGE_MS } from "./messages";

const coordinate = z.string().regex(/^[A-Za-z0-9_-]{43}$/, "Invalid key.");

/** A P-256 public key in JWK form. Only the four fields that define the key are kept. */
export const publicJwk = z
  .object({ kty: z.literal("EC"), crv: z.literal("P-256"), x: coordinate, y: coordinate })
  .transform(({ kty, crv, x, y }) => ({ kty, crv, x, y }));
export type PublicJwk = z.infer<typeof publicJwk>;

/** A request signed by the phone: when it was made, and the signature (base64url, 64 bytes). */
export const signedFields = {
  issuedAt: z.number().int().positive(),
  signature: z.string().regex(/^[A-Za-z0-9_-]{86}$/, "Invalid signature."),
};

/** True when the phone's clock-stamp is within a minute of the server's, either way. */
export function isFresh(issuedAt: number, now = Date.now()): boolean {
  return Math.abs(now - issuedAt) <= SIGNATURE_MAX_AGE_MS;
}

/** Checks an ECDSA P-256 / SHA-256 signature made with Web Crypto in the browser. Never throws. */
export async function verifySignature(jwk: unknown, message: string, signature: string): Promise<boolean> {
  const parsed = publicJwk.safeParse(jwk);
  if (!parsed.success) return false;
  try {
    const key = await crypto.subtle.importKey("jwk", parsed.data, { name: "ECDSA", namedCurve: "P-256" }, false, [
      "verify",
    ]);
    return await crypto.subtle.verify(
      { name: "ECDSA", hash: "SHA-256" },
      key,
      fromBase64Url(signature),
      new TextEncoder().encode(message),
    );
  } catch {
    return false;
  }
}

// The exact text a phone signs for each kind of request. Shared by the browser and the server
// so both sides build byte-for-byte the same message.

export const SIGNATURE_MAX_AGE_MS = 60_000;

/** Proves, at registration, that the phone holds the private key for the public key it sends. */
export function registerMessage(employeeId: string, issuedAt: number): string {
  return `attendance-app:register:${employeeId}:${issuedAt}`;
}

/** Proves, when the app opens, that this phone still holds the key of a registered device. */
export function statusMessage(deviceId: string, issuedAt: number): string {
  return `attendance-app:status:${deviceId}:${issuedAt}`;
}

export function toBase64Url(bytes: ArrayBuffer | Uint8Array): string {
  const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let binary = "";
  for (const b of view) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function fromBase64Url(value: string): Uint8Array<ArrayBuffer> {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(value.length / 4) * 4, "=");
  const binary = atob(padded);
  const out = new Uint8Array(new ArrayBuffer(binary.length));
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}

/** Device states as the employee app sees them. */
export type DeviceState = "pending" | "active" | "rejected" | "revoked" | "blocked" | "unknown";

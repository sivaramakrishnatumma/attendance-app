"use client";

// The phone's device key. Created once per registration, kept in this site's IndexedDB.
// The private key is non-extractable: page scripts can use it to sign but can never read it out.
import { toBase64Url } from "@/lib/device/messages";

const DB_NAME = "attendance-device";
const STORE = "keys";
const RECORD = "current";

export type StoredDevice = {
  privateKey: CryptoKey;
  publicJwk: JsonWebKey;
  deviceId: string | null;
  createdAt: number;
};

export function deviceKeysSupported(): boolean {
  return typeof window !== "undefined" && "indexedDB" in window && !!window.crypto?.subtle;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function run<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb();
  try {
    return await new Promise<T>((resolve, reject) => {
      const request = action(db.transaction(STORE, mode).objectStore(STORE));
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  } finally {
    db.close();
  }
}

export async function loadDevice(): Promise<StoredDevice | null> {
  const value = await run<StoredDevice | undefined>("readonly", (s) => s.get(RECORD));
  return value ?? null;
}

async function saveDevice(device: StoredDevice): Promise<void> {
  await run("readwrite", (s) => s.put(device, RECORD));
}

/** Makes a new key pair and stores it (replacing any earlier one). Returns the public half. */
export async function createDeviceKey(): Promise<StoredDevice> {
  const pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, false, ["sign", "verify"]);
  const publicJwk = await crypto.subtle.exportKey("jwk", pair.publicKey);
  const device: StoredDevice = { privateKey: pair.privateKey, publicJwk, deviceId: null, createdAt: Date.now() };
  await saveDevice(device);
  return device;
}

export async function rememberDeviceId(device: StoredDevice, deviceId: string): Promise<StoredDevice> {
  const updated = { ...device, deviceId };
  await saveDevice(updated);
  return updated;
}

/** Signs a message with the device key; returns the signature as base64url. */
export async function signWithDevice(device: StoredDevice, message: string): Promise<string> {
  const signature = await crypto.subtle.sign(
    { name: "ECDSA", hash: "SHA-256" },
    device.privateKey,
    new TextEncoder().encode(message),
  );
  return toBase64Url(signature);
}

/** iPhone browsers may wipe a site's storage unless the app is on the home screen. */
export function isIosNotInstalled(): boolean {
  if (typeof navigator === "undefined") return false;
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const standalone =
    (navigator as Navigator & { standalone?: boolean }).standalone === true ||
    window.matchMedia?.("(display-mode: standalone)").matches;
  return ios && !standalone;
}

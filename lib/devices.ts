import "server-only";
import { and, desc, eq, inArray, ne, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";

const { devices, employees } = schema;

export type DeviceStatus = (typeof schema.deviceStatus.enumValues)[number];

/** A readable "Chrome on Android" from the browser's user-agent string. */
export function describeBrowser(userAgent: string | null | undefined): string {
  if (!userAgent) return "Unknown browser";
  const os = /iPhone|iPad|iPod/.test(userAgent)
    ? "iOS"
    : /Android/.test(userAgent)
      ? "Android"
      : /Mac OS X/.test(userAgent)
        ? "macOS"
        : /Windows/.test(userAgent)
          ? "Windows"
          : /Linux/.test(userAgent)
            ? "Linux"
            : "another system";
  const browser = /EdgA?\//.test(userAgent)
    ? "Edge"
    : /SamsungBrowser\//.test(userAgent)
      ? "Samsung Internet"
      : /(CriOS|Chrome)\//.test(userAgent)
        ? "Chrome"
        : /(FxiOS|Firefox)\//.test(userAgent)
          ? "Firefox"
          : /Safari\//.test(userAgent)
            ? "Safari"
            : "a browser";
  return `${browser} on ${os}`;
}

export async function countPendingDevices(): Promise<number> {
  const [row] = await db()
    .select({ n: sql<number>`count(*)::int` })
    .from(devices)
    .innerJoin(employees, eq(employees.id, devices.employeeId))
    .where(and(eq(devices.status, "pending"), eq(employees.isActive, true)));
  return row?.n ?? 0;
}

export type PendingRequest = {
  id: string;
  name: string;
  userAgent: string | null;
  requestedAt: Date;
  employeeName: string;
  employeeEmail: string;
  replaces: { id: string; name: string } | null;
};

/** Waiting requests from active employees, oldest first. */
export async function listPendingDevices(): Promise<PendingRequest[]> {
  const rows = await db()
    .select({
      id: devices.id,
      name: devices.name,
      userAgent: devices.userAgent,
      requestedAt: devices.requestedAt,
      replacesDeviceId: devices.replacesDeviceId,
      employeeName: employees.name,
      employeeEmail: employees.email,
    })
    .from(devices)
    .innerJoin(employees, eq(employees.id, devices.employeeId))
    .where(and(eq(devices.status, "pending"), eq(employees.isActive, true)))
    .orderBy(devices.requestedAt);

  const replacedIds = rows.map((r) => r.replacesDeviceId).filter((id): id is string => !!id);
  const replaced = replacedIds.length
    ? await db().select({ id: devices.id, name: devices.name, status: devices.status }).from(devices).where(inArray(devices.id, replacedIds))
    : [];
  return rows.map(({ replacesDeviceId, ...row }) => {
    const old = replaced.find((d) => d.id === replacesDeviceId && d.status === "active");
    return { ...row, replaces: old ? { id: old.id, name: old.name } : null };
  });
}

export type RegisteredDevice = {
  id: string;
  name: string;
  userAgent: string | null;
  status: DeviceStatus;
  decidedAt: Date | null;
  lastUsedAt: Date | null;
  employeeName: string;
  employeeEmail: string;
};

/** Every decided phone (approved, revoked, blocked, rejected), approved first, then newest. */
export async function listRegisteredDevices(): Promise<RegisteredDevice[]> {
  return db()
    .select({
      id: devices.id,
      name: devices.name,
      userAgent: devices.userAgent,
      status: devices.status,
      decidedAt: devices.decidedAt,
      lastUsedAt: devices.lastUsedAt,
      employeeName: employees.name,
      employeeEmail: employees.email,
    })
    .from(devices)
    .innerJoin(employees, eq(employees.id, devices.employeeId))
    .where(ne(devices.status, "pending"))
    .orderBy(sql`(${devices.status} = 'active') desc`, desc(devices.decidedAt))
    .limit(200);
}

export async function getDevice(id: string) {
  const [row] = await db().select().from(devices).where(eq(devices.id, id)).limit(1);
  return row ?? null;
}

export async function getActiveDevice(employeeId: string) {
  const [row] = await db()
    .select()
    .from(devices)
    .where(and(eq(devices.employeeId, employeeId), eq(devices.status, "active")))
    .limit(1);
  return row ?? null;
}

/** Which admin actions are allowed from which status. */
export const TRANSITIONS = {
  approve: { from: ["pending"], to: "active" },
  reject: { from: ["pending"], to: "rejected" },
  revoke: { from: ["active"], to: "revoked" },
  block: { from: ["pending", "active"], to: "blocked" },
} as const satisfies Record<string, { from: readonly DeviceStatus[]; to: DeviceStatus }>;
export type DeviceAction = keyof typeof TRANSITIONS;

export function canApply(action: DeviceAction, status: DeviceStatus): boolean {
  return (TRANSITIONS[action].from as readonly DeviceStatus[]).includes(status);
}

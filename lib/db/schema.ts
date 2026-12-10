import { sql } from "drizzle-orm";
import {
  bigserial,
  boolean,
  check,
  date,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

const ts = (name: string) => timestamp(name, { withTimezone: true });

export const deviceStatus = pgEnum("device_status", [
  "pending",
  "active",
  "rejected",
  "revoked",
  "blocked",
]);
export const attendanceAction = pgEnum("attendance_action", ["check_in", "check_out"]);
export const sessionSubject = pgEnum("session_subject", ["employee", "admin"]);
export const statusOverride = pgEnum("attendance_status_override", ["present", "absent"]);

export const employees = pgTable(
  "employees",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    employeeCode: text("employee_code").notNull(),
    name: text("name").notNull(),
    email: text("email").notNull(),
    mobile: text("mobile").notNull(),
    passwordHash: text("password_hash").notNull(),
    mustChangePassword: boolean("must_change_password").notNull().default(true),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: ts("created_at").notNull().defaultNow(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
    deactivatedAt: ts("deactivated_at"),
  },
  (t) => [
    uniqueIndex("employees_code_unique").on(sql`lower(${t.employeeCode})`),
    uniqueIndex("employees_email_unique").on(sql`lower(${t.email})`),
  ],
);

export const devices = pgTable(
  "devices",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    employeeId: uuid("employee_id")
      .notNull()
      .references(() => employees.id),
    name: text("name").notNull(),
    publicKey: jsonb("public_key").notNull(),
    userAgent: text("user_agent"),
    status: deviceStatus("status").notNull().default("pending"),
    replacesDeviceId: uuid("replaces_device_id"),
    requestedAt: ts("requested_at").notNull().defaultNow(),
    decidedAt: ts("decided_at"),
    lastUsedAt: ts("last_used_at"),
  },
  (t) => [
    // One approved phone per employee, and at most one waiting request.
    uniqueIndex("devices_one_active").on(t.employeeId).where(sql`${t.status} = 'active'`),
    uniqueIndex("devices_one_pending").on(t.employeeId).where(sql`${t.status} = 'pending'`),
  ],
);

export const officeSettings = pgTable(
  "office_settings",
  {
    id: smallint("id").primaryKey().default(1),
    name: text("name").notNull().default("Head Office"),
    address: text("address").notNull().default(""),
    latitude: doublePrecision("latitude"),
    longitude: doublePrecision("longitude"),
    radiusM: integer("radius_m").notNull().default(150),
    maxAccuracyM: integer("max_accuracy_m").notNull().default(50),
    timezone: text("timezone").notNull().default("Asia/Kolkata"),
    // Days of the week that are off: 0 = Sunday … 6 = Saturday.
    weeklyOffs: smallint("weekly_offs").array().notNull().default(sql`'{0,6}'::smallint[]`),
    requireDeviceApproval: boolean("require_device_approval").notNull().default(true),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [
    check("office_settings_single_row", sql`${t.id} = 1`),
    check("office_settings_radius", sql`${t.radiusM} between 10 and 5000`),
    check("office_settings_accuracy", sql`${t.maxAccuracyM} between 5 and 1000`),
  ],
);

export const sessions = pgTable(
  "sessions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tokenHash: text("token_hash").notNull().unique(),
    subject: sessionSubject("subject").notNull(),
    employeeId: uuid("employee_id").references(() => employees.id),
    createdAt: ts("created_at").notNull().defaultNow(),
    expiresAt: ts("expires_at").notNull(),
    revokedAt: ts("revoked_at"),
  },
  (t) => [index("sessions_employee_idx").on(t.employeeId)],
);

export const attendanceChallenges = pgTable("attendance_challenges", {
  nonce: text("nonce").primaryKey(),
  employeeId: uuid("employee_id")
    .notNull()
    .references(() => employees.id),
  deviceId: uuid("device_id")
    .notNull()
    .references(() => devices.id),
  action: attendanceAction("action").notNull(),
  createdAt: ts("created_at").notNull().defaultNow(),
  expiresAt: ts("expires_at").notNull(),
  usedAt: ts("used_at"),
});

export const attendance = pgTable(
  "attendance",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    employeeId: uuid("employee_id")
      .notNull()
      .references(() => employees.id),
    workDate: date("work_date").notNull(),
    checkInAt: ts("check_in_at"),
    checkInLat: doublePrecision("check_in_lat"),
    checkInLng: doublePrecision("check_in_lng"),
    checkInAccuracyM: doublePrecision("check_in_accuracy_m"),
    checkInDistanceM: doublePrecision("check_in_distance_m"),
    checkInDeviceId: uuid("check_in_device_id").references(() => devices.id),
    checkOutAt: ts("check_out_at"),
    checkOutLat: doublePrecision("check_out_lat"),
    checkOutLng: doublePrecision("check_out_lng"),
    checkOutAccuracyM: doublePrecision("check_out_accuracy_m"),
    checkOutDistanceM: doublePrecision("check_out_distance_m"),
    checkOutDeviceId: uuid("check_out_device_id").references(() => devices.id),
    workedMinutes: integer("worked_minutes"),
    // Set only by an admin correction; normally the status is worked out from the times.
    statusOverride: statusOverride("status_override"),
    createdAt: ts("created_at").notNull().defaultNow(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("attendance_one_per_day").on(t.employeeId, t.workDate),
    index("attendance_date_idx").on(t.workDate),
  ],
);

export const attendanceCorrections = pgTable("attendance_corrections", {
  id: uuid("id").primaryKey().defaultRandom(),
  attendanceId: uuid("attendance_id")
    .notNull()
    .references(() => attendance.id),
  before: jsonb("before").notNull(),
  after: jsonb("after").notNull(),
  reason: text("reason").notNull(),
  createdBy: text("created_by").notNull(),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const attendanceAttempts = pgTable(
  "attendance_attempts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    employeeId: uuid("employee_id").references(() => employees.id),
    deviceId: uuid("device_id").references(() => devices.id),
    action: attendanceAction("action").notNull(),
    reasonCode: text("reason_code").notNull(),
    lat: doublePrecision("lat"),
    lng: doublePrecision("lng"),
    accuracyM: doublePrecision("accuracy_m"),
    distanceM: doublePrecision("distance_m"),
    ip: text("ip"),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("attendance_attempts_created_idx").on(t.createdAt)],
);

export const auditLog = pgTable(
  "audit_log",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    actorType: text("actor_type").notNull(), // employee | admin | system
    actorId: text("actor_id"),
    action: text("action").notNull(),
    targetType: text("target_type"),
    targetId: text("target_id"),
    details: jsonb("details"),
    ip: text("ip"),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("audit_log_created_idx").on(t.createdAt)],
);

export const authThrottle = pgTable("auth_throttle", {
  key: text("key").primaryKey(),
  failures: integer("failures").notNull().default(0),
  windowStartedAt: ts("window_started_at").notNull().defaultNow(),
  lockedUntil: ts("locked_until"),
});

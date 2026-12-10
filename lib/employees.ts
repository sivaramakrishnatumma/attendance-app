import "server-only";
import { and, asc, eq, ilike, or, sql } from "drizzle-orm";
import { db, schema } from "@/lib/db";

const { employees, devices } = schema;

export type PhoneState = "approved" | "waiting" | "none";
export type EmployeeListFilter = "active" | "inactive" | "all";

export type EmployeeRow = {
  id: string;
  employeeCode: string;
  name: string;
  email: string;
  mobile: string;
  isActive: boolean;
  mustChangePassword: boolean;
  phone: PhoneState;
};

/** Employees for the admin list, with whether each has an approved or waiting phone. */
export async function listEmployees(filter: EmployeeListFilter, search: string): Promise<EmployeeRow[]> {
  const term = search.trim();
  const rows = await db()
    .select({
      id: employees.id,
      employeeCode: employees.employeeCode,
      name: employees.name,
      email: employees.email,
      mobile: employees.mobile,
      isActive: employees.isActive,
      mustChangePassword: employees.mustChangePassword,
      hasActive: sql<boolean>`exists (select 1 from ${devices} d where d.employee_id = ${employees.id} and d.status = 'active')`,
      hasPending: sql<boolean>`exists (select 1 from ${devices} d where d.employee_id = ${employees.id} and d.status = 'pending')`,
    })
    .from(employees)
    .where(
      and(
        filter === "all" ? undefined : eq(employees.isActive, filter === "active"),
        term
          ? or(ilike(employees.name, `%${escapeLike(term)}%`), ilike(employees.employeeCode, `%${escapeLike(term)}%`))
          : undefined,
      ),
    )
    .orderBy(asc(employees.name));

  return rows.map(({ hasActive, hasPending, ...row }) => ({
    ...row,
    phone: hasActive ? "approved" : hasPending ? "waiting" : "none",
  }));
}

export async function countEmployees(): Promise<{ active: number; inactive: number }> {
  const [row] = await db()
    .select({
      active: sql<number>`count(*) filter (where ${employees.isActive})::int`,
      inactive: sql<number>`count(*) filter (where not ${employees.isActive})::int`,
    })
    .from(employees);
  return { active: row?.active ?? 0, inactive: row?.inactive ?? 0 };
}

export async function getEmployee(id: string) {
  if (!isUuid(id)) return null;
  const [row] = await db().select().from(employees).where(eq(employees.id, id)).limit(1);
  return row ?? null;
}

export function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (c) => `\\${c}`);
}

/** Turns a Postgres unique-violation into a message for the form, or null for any other error. */
export function duplicateMessage(error: unknown): string | null {
  const cause = (error as { cause?: { code?: string; constraint_name?: string } })?.cause ?? error;
  const { code, constraint_name: constraint } = (cause ?? {}) as { code?: string; constraint_name?: string };
  if (code !== "23505") return null;
  if (constraint === "employees_code_unique") return "Another employee already has this employee ID.";
  if (constraint === "employees_email_unique") return "Another employee already uses this email address.";
  return "This would duplicate an existing employee.";
}

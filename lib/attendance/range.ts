import { isUuid } from "@/lib/employees-shared";
import { daysBetween, isDate } from "./status";

export const MAX_RANGE_DAYS = 366;
export const PAGE_SIZE = 50;

export type RangeQuery = { from: string; to: string; employeeId: string | null; page: number; problem: string | null };

/** Reads ?from&to&employee&page; falls back to this month so far. Shared by the page and the export. */
export function parseRange(params: Record<string, string | string[] | undefined>, today: string): RangeQuery {
  const one = (k: string) => (typeof params[k] === "string" ? (params[k] as string) : undefined);
  const monthStart = `${today.slice(0, 7)}-01`;
  let from = isDate(one("from")) ? one("from")! : monthStart;
  let to = isDate(one("to")) ? one("to")! : today;
  let problem: string | null = null;
  if (to > today) to = today;
  if (from > to) {
    problem = "The start date was after the end date, so the dates were swapped.";
    [from, to] = [to, from];
  }
  if (daysBetween(from, to) > MAX_RANGE_DAYS) {
    problem = `A range can be at most ${MAX_RANGE_DAYS} days; showing the last ${MAX_RANGE_DAYS}.`;
    const end = Date.parse(`${to}T00:00:00Z`);
    from = new Date(end - (MAX_RANGE_DAYS - 1) * 86_400_000).toISOString().slice(0, 10);
  }
  const employee = one("employee");
  const page = Math.max(1, Math.min(10_000, Number.parseInt(one("page") ?? "1", 10) || 1));
  return { from, to, employeeId: employee && isUuid(employee) ? employee : null, page, problem };
}

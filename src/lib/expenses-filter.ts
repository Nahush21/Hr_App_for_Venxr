import type { ExpenseStatus } from "./expenses";

export const FILTER_STATUSES: (ExpenseStatus | "all")[] = ["all", "submitted", "approved", "paid", "rejected", "cancelled"];

/** Validated month ("YYYY-MM", default: current IST month) and status filter from the query string. */
export function readFilters(params: { month?: string; status?: string }, now = new Date()) {
  const thisMonth = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit" }).format(now);
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(params.month ?? "") ? params.month! : thisMonth;
  const status = (FILTER_STATUSES as string[]).includes(params.status ?? "") ? (params.status as ExpenseStatus | "all") : "all";
  const [y, m] = month.split("-").map(Number);
  const next = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10);
  return { month, status, from: `${month}-01`, to: next };
}

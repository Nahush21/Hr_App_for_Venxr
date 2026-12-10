import "server-only";
import type { Half, RequestStatus } from "./requests";
import type { RequestRow } from "./requests-server";
import { createClient } from "./supabase/server";

export type BalanceSummary = { typeId: string; name: string; available: number };
export type LeaveDay = { status: Extract<RequestStatus, "approved" | "pending">; half: Half };

type BalanceRow = {
  leave_type_id: string;
  remaining: number;
  leave_types: { name: string; active: boolean } | { name: string; active: boolean }[] | null;
};

/** Days left per active leave type this year, minus days held by pending requests (as the Leave page shows). */
export async function getLeaveSummary(employeeId: string, year: number, myLeave: RequestRow[]): Promise<BalanceSummary[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("leave_balances")
    .select("leave_type_id,remaining,leave_types(name,active)")
    .eq("employee_id", employeeId)
    .eq("year", year)
    .returns<BalanceRow[]>();

  return (data ?? [])
    .map((b) => ({ ...b, type: Array.isArray(b.leave_types) ? b.leave_types[0] : b.leave_types }))
    .filter((b) => b.type?.active)
    .map((b) => {
      const pending = myLeave
        .filter((r) => r.status === "pending" && r.leave_type?.name === b.type!.name && r.start_date.startsWith(String(year)))
        .reduce((sum, r) => sum + Number(r.days), 0);
      return { typeId: b.leave_type_id, name: b.type!.name, available: Math.max(Number(b.remaining) - pending, 0) };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** My approved and pending leave days between two dates (RLS: own rows). Approved wins over pending. */
export async function getMyLeaveDays(employeeId: string, from: string, to: string): Promise<Map<string, LeaveDay>> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("request_days")
    .select("day,half,requests!inner(kind,status,requester_id)")
    .eq("requests.requester_id", employeeId)
    .eq("requests.kind", "leave")
    .in("requests.status", ["approved", "pending"])
    .gte("day", from)
    .lte("day", to)
    .returns<{ day: string; half: Half; requests: { status: "approved" | "pending" } | { status: "approved" | "pending" }[] }[]>();

  const days = new Map<string, LeaveDay>();
  for (const row of data ?? []) {
    const status = (Array.isArray(row.requests) ? row.requests[0] : row.requests)?.status;
    if (!status) continue;
    if (days.get(row.day)?.status === "approved") continue;
    days.set(row.day, { status, half: row.half });
  }
  return days;
}

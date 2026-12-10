import "server-only";
import type { ExpenseCategory, ExpenseStatus } from "./expenses";
import type { PendingCounts } from "./pending";
import type { Half, RequestStatus } from "./requests";
import type { RequestRow } from "./requests-server";
import { createClient } from "./supabase/server";

export type BalanceSummary = { typeId: string; name: string; available: number };
export type LeaveDay = { status: Extract<RequestStatus, "approved" | "pending">; half: Half };

export type CalendarRequestItem = {
  id: string;
  kind: "leave" | "wfh";
  status: Extract<RequestStatus, "approved" | "pending">;
  half: Half;
  label: string;
};

export type CalendarSessionItem = {
  id: string;
  mode: "office" | "wfh";
  status: string;
  minutes: number;
  checkInAt: string;
  checkOutAt: string | null;
  officeName: string | null;
};

export type CalendarExpenseItem = {
  id: string;
  category: ExpenseCategory;
  amount: number;
  description: string;
  status: ExpenseStatus;
};

export type CalendarFixItem = { id: string; status: RequestStatus; byHr: boolean };

export type CalendarDayDetail = {
  requests: CalendarRequestItem[];
  /** Regularisation requests for this day (the employee's own, or HR's correction). */
  fixes: CalendarFixItem[];
  sessions: CalendarSessionItem[];
  totalMinutes: number;
  expenses: CalendarExpenseItem[];
  birthdays: { id: string; name: string }[];
};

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

/** Per-day attendance sessions, leave, WFH, and expenses for the visible month (plain serializable map). */
export async function getMonthCalendarDetails(
  employeeId: string,
  from: string,
  to: string,
  opts: { attendance: boolean; leave: boolean; wfh: boolean; expenses: boolean },
): Promise<Record<string, CalendarDayDetail>> {
  const supabase = await createClient();
  const kinds: ("leave" | "wfh")[] = [opts.leave && "leave", opts.wfh && "wfh"].filter(Boolean) as ("leave" | "wfh")[];

  type ReqDayRow = {
    day: string;
    half: Half;
    requests:
      | { id: string; kind: "leave" | "wfh"; status: "approved" | "pending"; leave_types: { name: string } | { name: string }[] | null }
      | { id: string; kind: "leave" | "wfh"; status: "approved" | "pending"; leave_types: { name: string } | { name: string }[] | null }[];
  };
  type SessionRow = {
    id: string;
    work_date: string;
    mode: "office" | "wfh";
    status: string;
    minutes: number;
    check_in_at: string;
    check_out_at: string | null;
    offices: { name: string } | { name: string }[] | null;
  };
  type ClaimRow = {
    id: string;
    category: ExpenseCategory;
    amount: number;
    expense_date: string;
    description: string;
    status: ExpenseStatus;
  };
  type BirthdayRow = { id: string; full_name: string; date_of_birth: string };
  type FixRow = { id: string; start_date: string; status: RequestStatus; requester_id: string; created_by: string | null };

  const [reqRes, attRes, expRes, bdayRes, fixRes] = await Promise.all([
    kinds.length > 0
      ? supabase
          .from("request_days")
          .select("day,half,requests!inner(id,kind,status,requester_id,leave_types(name))")
          .eq("requests.requester_id", employeeId)
          .in("requests.kind", kinds)
          .in("requests.status", ["approved", "pending"])
          .gte("day", from)
          .lte("day", to)
          .returns<ReqDayRow[]>()
      : Promise.resolve({ data: [] as ReqDayRow[] }),
    opts.attendance
      ? supabase
          .from("attendance_sessions")
          .select("id,work_date,mode,status,minutes,check_in_at,check_out_at,offices(name)")
          .eq("employee_id", employeeId)
          .gte("work_date", from)
          .lte("work_date", to)
          .order("check_in_at", { ascending: true })
          .returns<SessionRow[]>()
      : Promise.resolve({ data: [] as SessionRow[] }),
    opts.expenses
      ? supabase
          .from("expense_claims")
          .select("id,category,amount,expense_date,description,status")
          .eq("employee_id", employeeId)
          .gte("expense_date", from)
          .lte("expense_date", to)
          .order("created_at", { ascending: true })
          .returns<ClaimRow[]>()
      : Promise.resolve({ data: [] as ClaimRow[] }),
    supabase
      .from("employees")
      .select("id,full_name,date_of_birth")
      .eq("active", true)
      .not("date_of_birth", "is", null)
      .returns<BirthdayRow[]>(),
    opts.attendance
      ? supabase
          .from("requests")
          .select("id,start_date,status,requester_id,created_by")
          .eq("requester_id", employeeId)
          .eq("kind", "regularisation")
          .in("status", ["pending", "approved", "rejected"])
          .gte("start_date", from)
          .lte("start_date", to)
          .order("created_at", { ascending: true })
          .returns<FixRow[]>()
      : Promise.resolve({ data: [] as FixRow[] }),
  ]);

  const byDay: Record<string, CalendarDayDetail> = {};
  const ensure = (day: string): CalendarDayDetail =>
    (byDay[day] ??= { requests: [], fixes: [], sessions: [], totalMinutes: 0, expenses: [], birthdays: [] });

  for (const row of reqRes.data ?? []) {
    const req = Array.isArray(row.requests) ? row.requests[0] : row.requests;
    if (!req) continue;
    const lt = Array.isArray(req.leave_types) ? req.leave_types[0] : req.leave_types;
    const label = req.kind === "wfh" ? "Work from home" : `${lt?.name ?? "Leave"} leave`;
    ensure(row.day).requests.push({
      id: req.id,
      kind: req.kind,
      status: req.status,
      half: row.half,
      label,
    });
  }

  for (const s of attRes.data ?? []) {
    const office = Array.isArray(s.offices) ? s.offices[0] : s.offices;
    const entry = ensure(s.work_date);
    entry.sessions.push({
      id: s.id,
      mode: s.mode,
      status: s.status,
      minutes: s.minutes,
      checkInAt: s.check_in_at,
      checkOutAt: s.check_out_at,
      officeName: office?.name ?? null,
    });
    if (s.status === "closed" || s.status === "regularised") {
      entry.totalMinutes += s.minutes;
    } else if (s.status === "open") {
      entry.totalMinutes += Math.max(0, Math.floor((Date.now() - Date.parse(s.check_in_at)) / 60000));
    }
  }

  for (const c of expRes.data ?? []) {
    ensure(c.expense_date).expenses.push({
      id: c.id,
      category: c.category,
      amount: Number(c.amount),
      description: c.description,
      status: c.status,
    });
  }

  for (const f of fixRes.data ?? []) {
    ensure(f.start_date).fixes.push({ id: f.id, status: f.status, byHr: f.created_by !== null && f.created_by !== f.requester_id });
  }

  // Match active teammates' birthdays falling within the visible [from, to] month window (by MM-DD).
  const monthPrefix = from.slice(0, 7);
  for (const b of bdayRes.data ?? []) {
    const mmdd = b.date_of_birth.slice(5, 10);
    const dayKey = `${monthPrefix}-${mmdd.slice(3, 5)}`;
    if (b.date_of_birth.slice(5, 7) === from.slice(5, 7) && dayKey >= from && dayKey <= to) {
      ensure(dayKey).birthdays.push({ id: b.id, name: b.full_name });
    }
  }

  return byDay;
}

export type PendingSummary = {
  /** Requests and claims waiting for this person's decision (null when they never approve). */
  waiting: PendingCounts | null;
  /** HR only: approved claims waiting to be paid. */
  toPay: number;
  /** HR only: leave, WFH and fix requests still with someone else (a manager), which HR can step in on. */
  withOthers: number;
  /** This person's own requests and claims still waiting (null for the super-admin account). */
  mine: (PendingCounts & { awaitingPayment: number }) | null;
};

const emptyCounts = (): PendingCounts => ({ leave: 0, wfh: 0, regularisation: 0, expenses: 0 });

/** Everything pending for the Home banner, split into "waiting for you" and "your requests". */
export async function getPendingSummary(
  employeeId: string,
  opts: { approves: boolean; paysClaims: boolean; makesRequests: boolean; requests: boolean; expenses: boolean },
): Promise<PendingSummary> {
  const supabase = await createClient();
  const none = Promise.resolve({ data: null as unknown[] | null, count: 0 as number | null });
  const [inbox, claimInbox, toPay, myReqs, myClaims, allInbox] = await Promise.all([
    opts.approves && opts.requests ? supabase.rpc("approval_inbox", { p_scope: "mine" }) : none,
    opts.approves && opts.expenses ? supabase.rpc("expense_inbox") : none,
    opts.paysClaims && opts.expenses
      ? supabase.from("expense_claims").select("id", { count: "exact", head: true }).eq("status", "approved")
      : none,
    opts.makesRequests
      ? supabase.from("requests").select("kind").eq("requester_id", employeeId).eq("status", "pending")
      : none,
    opts.makesRequests && opts.expenses
      ? supabase.from("expense_claims").select("status").eq("employee_id", employeeId).in("status", ["submitted", "approved"])
      : none,
    opts.paysClaims && opts.requests ? supabase.rpc("approval_inbox", { p_scope: "all" }) : none,
  ]);

  let waiting: PendingCounts | null = null;
  if (opts.approves) {
    waiting = emptyCounts();
    for (const r of (inbox.data ?? []) as { kind: "leave" | "wfh" | "regularisation" }[]) waiting[r.kind] += 1;
    waiting.expenses = (claimInbox.data ?? []).length;
  }

  let mine: PendingSummary["mine"] = null;
  if (opts.makesRequests) {
    mine = { ...emptyCounts(), awaitingPayment: 0 };
    for (const r of (myReqs.data ?? []) as { kind: "leave" | "wfh" | "regularisation" }[]) mine[r.kind] += 1;
    for (const c of (myClaims.data ?? []) as { status: ExpenseStatus }[]) {
      if (c.status === "submitted") mine.expenses += 1;
      else mine.awaitingPayment += 1;
    }
  }

  const withOthers = Math.max(0, (allInbox.data ?? []).length - (inbox.data ?? []).length);
  return { waiting, toPay: toPay.count ?? 0, withOthers, mine };
}

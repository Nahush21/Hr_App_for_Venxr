// Request rules shared by the screens. The database decides; these only preview.
// countRequestDays mirrors public.request_dates() (weekdays that aren't company holidays, 0028).
import { formatPayMonth } from "./salary";

export type RequestKind = "leave" | "wfh" | "regularisation";
export type RequestStatus = "pending" | "approved" | "rejected" | "cancelled";
export type Half = "first" | "second" | null;

const IST = "Asia/Kolkata";

function parseDay(s: string): Date {
  return new Date(`${s}T00:00:00Z`);
}

const NO_HOLIDAYS: ReadonlySet<string> = new Set();

/** Working days (weekdays, not holidays) from start to end inclusive; a half day is 0.5. 0 if the range is invalid. */
export function countRequestDays(start: string, end: string, half: Half, holidays: ReadonlySet<string> = NO_HOLIDAYS): number {
  if (!start || !end || end < start) return 0;
  if (half) return start === end && !isWeekend(start) && !holidays.has(start) ? 0.5 : 0;
  let n = 0;
  for (let d = parseDay(start); d <= parseDay(end); d.setUTCDate(d.getUTCDate() + 1)) {
    const dow = d.getUTCDay();
    if (dow !== 0 && dow !== 6 && !holidays.has(d.toISOString().slice(0, 10))) n++;
  }
  return n;
}

export function isWeekend(day: string): boolean {
  const dow = parseDay(day).getUTCDay();
  return dow === 0 || dow === 6;
}

/** "Mon, 21 Dec", "21–22 Dec", "Mon, 21 Dec (first half)". */
export function describeDates(start: string, end: string, half: Half): string {
  const fmt = (s: string, opts: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat("en-IN", { ...opts, timeZone: "UTC" }).format(parseDay(s));
  if (start === end) {
    const day = fmt(start, { weekday: "short", day: "numeric", month: "short" });
    return half ? `${day} (${half} half)` : day;
  }
  const sameMonth = start.slice(0, 7) === end.slice(0, 7);
  return sameMonth
    ? `${fmt(start, { day: "numeric" })}–${fmt(end, { day: "numeric", month: "short" })}`
    : `${fmt(start, { day: "numeric", month: "short" })} – ${fmt(end, { day: "numeric", month: "short" })}`;
}

export const STATUS_CHIP: Record<RequestStatus, { label: string; tone: "warning" | "success" | "danger" | "neutral" }> = {
  pending: { label: "Pending", tone: "warning" },
  approved: { label: "Approved", tone: "success" },
  rejected: { label: "Rejected", tone: "danger" },
  cancelled: { label: "Cancelled", tone: "neutral" },
};

export const KIND_LABEL: Record<RequestKind, string> = {
  leave: "Leave",
  wfh: "Work from home",
  regularisation: "Regularisation",
};

const NOTIFICATION_TEXT: Record<string, (who: string, what: string) => string> = {
  request_submitted: (who, what) => `${who} asked for ${what}`,
  request_approved: (who, what) => `${who} approved your ${what}`,
  request_rejected: (who, what) => `${who} rejected your ${what}`,
  request_question: (who, what) => `${who} has a question about your ${what}`,
  request_reply: (who, what) => `${who} replied about their ${what}`,
  attendance_corrected: (who) => `${who} corrected your attendance`,
};

/** One line for the notification list. */
const BADGE_TEXT: Record<string, (who: string, badge: string) => string> = {
  badge_awarded: (who, badge) => `${who} gave you the ${badge} badge`,
  badge_nominated: (who, badge) => `${who} nominated a colleague for the ${badge} badge`,
};

const EXPENSE_TEXT: Record<string, (who: string, what: string) => string> = {
  expense_submitted: (who, what) => `${who} claimed ${what}`,
  expense_approved: (who, what) => `${who} approved your ${what} claim`,
  expense_rejected: (who, what) => `${who} rejected your ${what} claim`,
  expense_paid: (who, what) => `${who} paid your ${what} claim`,
};

export function notificationText(n: {
  kind: string;
  actor_name: string | null;
  actor_id?: string | null;
  viewer_id?: string | null;
  request_kind: RequestKind | null;
  leave_type: string | null;
  start_date: string | null;
  end_date: string | null;
  half: Half;
  expense_amount?: number | null;
  badge_name?: string | null;
  detail?: string | null;
  question_body?: string | null;
}): string {
  if (n.kind === "birthday_today") {
    const who = n.actor_name ?? n.detail ?? "A teammate";
    if (n.viewer_id && n.actor_id && n.viewer_id === n.actor_id) {
      return "Happy Birthday! Wishing you a wonderful year ahead 🎉";
    }
    return `Today is ${who}'s birthday — send your wishes!`;
  }
  if (n.kind === "payslip_published") {
    const month = n.detail ? formatPayMonth(n.detail) : "this month";
    return `Your payslip for ${month} is ready (visible 25th–5th)`;
  }
  if (n.kind === "salary_window_open") {
    return "Your salary breakdown & payslips are now unlocked (visible 25th–5th)";
  }
  if (n.kind === "missed_punch_reminder") {
    const when = n.detail ? describeDates(n.detail, n.detail, null) : "a recent workday";
    return `Missed check-out on ${when} — submit an attendance regularisation`;
  }
  if (n.kind in BADGE_TEXT) return BADGE_TEXT[n.kind](n.actor_name ?? "Someone", n.badge_name ?? "new");
  if (n.kind in EXPENSE_TEXT) {
    const amount = n.expense_amount != null
      ? new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2, minimumFractionDigits: Number(n.expense_amount) % 1 ? 2 : 0 }).format(Number(n.expense_amount))
      : "an expense";
    return EXPENSE_TEXT[n.kind](n.actor_name ?? "Someone", amount);
  }
  const what = n.request_kind === "leave" && n.leave_type ? `${n.leave_type} leave` : n.request_kind ? KIND_LABEL[n.request_kind].toLowerCase() : "a request";
  const when = n.start_date && n.end_date ? ` on ${describeDates(n.start_date, n.end_date, n.half)}` : "";
  const text = NOTIFICATION_TEXT[n.kind];
  const base = text ? text(n.actor_name ?? "Someone", what) + when : "Update on a request";
  if ((n.kind === "request_question" || n.kind === "request_reply") && n.question_body) {
    const snippet = n.question_body.length > 90 ? `${n.question_body.slice(0, 87)}…` : n.question_body;
    return `${base}: "${snippet}"`;
  }
  return base;
}

/** Today in India as YYYY-MM-DD (for date input defaults). */
export function todayIst(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: IST, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

/** Working days per month ("YYYY-MM") a new request would add (mirrors submit_wfh's per-month limit check). */
export function daysByMonth(start: string, end: string, half: Half, holidays: ReadonlySet<string> = NO_HOLIDAYS): Map<string, number> {
  const out = new Map<string, number>();
  if (!start || !end || end < start || (half && start !== end)) return out;
  for (let d = parseDay(start); d <= parseDay(end); d.setUTCDate(d.getUTCDate() + 1)) {
    const dow = d.getUTCDay();
    if (dow === 0 || dow === 6 || holidays.has(d.toISOString().slice(0, 10))) continue;
    const key = d.toISOString().slice(0, 7);
    out.set(key, (out.get(key) ?? 0) + (half ? 0.5 : 1));
  }
  return out;
}

/**
 * The first month where the WFH limit would be exceeded, or null if the request fits.
 * `used` holds pending + approved WFH days per month.
 */
export function wfhLimitProblem(limit: number | null, used: Record<string, number>, request: Map<string, number>): { month: string; left: number } | null {
  if (limit === null) return null;
  for (const [month, days] of request) {
    const already = used[month] ?? 0;
    if (already + days > limit) return { month, left: Math.max(limit - already, 0) };
  }
  return null;
}

export function monthName(month: string): string {
  return new Intl.DateTimeFormat("en-IN", { month: "long", timeZone: "UTC" }).format(parseDay(`${month}-01`));
}

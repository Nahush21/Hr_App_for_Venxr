// Leave rules shared by the screens. The database mirrors prorate() in
// public.prorate_quota() (supabase/migrations/0005_leave_setup.sql); keep them in step.

const IST = "Asia/Kolkata";

/** The leave year (calendar year) in IST. */
export function istYear(now = new Date()): number {
  return Number(new Intl.DateTimeFormat("en-IN", { year: "numeric", timeZone: IST }).format(now));
}

/**
 * Entitlement for `year` for someone who joined on `joiningDate` (YYYY-MM-DD).
 * - Joined before the year, or joining date unknown: the full quota.
 * - Joined after the year: 0.
 * - Joined during the year: quota × months left / 12, where the joining month counts
 *   as a full month if they joined on or before the 15th and as half a month after it.
 *   The result is rounded down to the nearest 0.5 day.
 */
export function prorate(quota: number, joiningDate: string | null, year: number): number {
  if (!joiningDate) return quota;
  const [y, m, d] = joiningDate.split("-").map(Number);
  if (y < year) return quota;
  if (y > year) return 0;
  const months = 12 - m + (d <= 15 ? 1 : 0.5);
  // + 1e-9 guards against binary rounding (e.g. 5.999999 → 5.5).
  return Math.floor((quota * months * 2) / 12 + 1e-9) / 2;
}

export const MAX_QUOTA = 365;

/** Parses a yearly quota typed by HR. Whole or half days, 0–365. */
export function parseQuota(raw: string): { ok: true; value: number } | { ok: false; error: string } {
  const text = raw.trim();
  if (!/^\d+(\.\d+)?$/.test(text)) return { ok: false, error: "Enter the yearly days as a number, for example 12 or 7.5." };
  const value = Number(text);
  if (value > MAX_QUOTA) return { ok: false, error: `A yearly quota can't be more than ${MAX_QUOTA} days.` };
  if (value * 2 !== Math.floor(value * 2)) return { ok: false, error: "Use whole or half days, for example 12 or 7.5." };
  return { ok: true, value };
}

/** Parses the monthly WFH limit. Blank means no limit. Max 23 (weekdays in a month). */
export function parseWfhLimit(raw: string): { ok: true; value: number | null } | { ok: false; error: string } {
  const text = raw.trim();
  if (text === "") return { ok: true, value: null };
  if (!/^\d+$/.test(text)) return { ok: false, error: "Enter whole days per month, or leave it blank for no limit." };
  const value = Number(text);
  if (value > 23) return { ok: false, error: "A month has at most 23 working days." };
  return { ok: true, value };
}

export function parseRegularisationLimit(raw: string): { ok: true; value: number | null } | { ok: false; error: string } {
  const text = raw.trim();
  if (text === "") return { ok: true, value: null };
  if (!/^\d+$/.test(text)) return { ok: false, error: "Enter whole regularisations per month, or leave it blank for no limit." };
  const value = Number(text);
  if (value > 31) return { ok: false, error: "A month has at most 31 days to regularise." };
  return { ok: true, value };
}

/** "1 day", "0.5 days", "6 days". */
export function formatDays(n: number): string {
  const text = Number.isInteger(n) ? String(n) : n.toFixed(1);
  return `${text} ${n === 1 ? "day" : "days"}`;
}

/** Earned leave (mirrors public.earned_quota): `earn` days per `per` days worked, never above the yearly cap. */
export function earnedDays(worked: number, per: number, earn: number, cap: number): number {
  return Math.min(cap, Math.floor(worked / per) * earn);
}

/** Parses an earned-leave rule: days earned (whole or half, up to 10) per days worked (1–365). */
export function parseAccrual(earnRaw: string, perRaw: string): { ok: true; earn: number; per: number } | { ok: false; error: string } {
  const earn = earnRaw.trim();
  const per = perRaw.trim();
  if (!/^\d+(\.\d+)?$/.test(earn) || Number(earn) <= 0 || Number(earn) > 10 || Number(earn) * 2 !== Math.floor(Number(earn) * 2)) {
    return { ok: false, error: "Days earned must be a whole or half day between 0.5 and 10." };
  }
  if (!/^\d+$/.test(per) || Number(per) < 1 || Number(per) > 365) {
    return { ok: false, error: "Days worked must be a whole number between 1 and 365." };
  }
  return { ok: true, earn: Number(earn), per: Number(per) };
}

/** "1 day per 30 days worked". */
export function describeAccrual(earn: number, per: number): string {
  return `${formatDays(earn)} per ${per} ${per === 1 ? "day" : "days"} worked`;
}

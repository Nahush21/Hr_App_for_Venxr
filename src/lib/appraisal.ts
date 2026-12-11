// Appraisal cycles (M8, decision-log #27): half-yearly on India's financial year (1 Apr–31 Mar).
// Badges received in the half count as evidence (decision-log #22).
import type { BadgeIcon } from "./badges";

export type FyHalf = "H1" | "H2";
export type CycleStatus = "scheduled" | "closed";
export type AppraisalCycle = {
  id: string;
  fy_start: number;
  half: FyHalf;
  review_from: string;
  review_to: string;
  note: string | null;
  status: CycleStatus;
  /** Departments taking part; null = everyone (0028). */
  departments: string[] | null;
  /** Names of ratings 1–5, set by HR per cycle (0028). */
  rating_labels: string[];
};

/** Which financial-year half a date (YYYY-MM-DD) falls in. FY 2026-27 starts 1 Apr 2026. */
export function fyHalfOf(day: string): { fy: number; half: FyHalf } {
  const year = Number(day.slice(0, 4));
  const month = Number(day.slice(5, 7));
  return { fy: month >= 4 ? year : year - 1, half: month >= 4 && month <= 9 ? "H1" : "H2" };
}

/** H1 = Apr–Sep of the FY's first year; H2 = Oct–Mar (mirrors public.appraisal_period). */
export function halfPeriod(fy: number, half: FyHalf): { from: string; to: string } {
  return half === "H1" ? { from: `${fy}-04-01`, to: `${fy}-09-30` } : { from: `${fy}-10-01`, to: `${fy + 1}-03-31` };
}

/** "FY 2026-27". */
export function fyLabel(fy: number): string {
  return `FY ${fy}-${String((fy + 1) % 100).padStart(2, "0")}`;
}

/** "H2 FY 2026-27 (Oct–Mar)". */
export function cycleLabel(fy: number, half: FyHalf): string {
  return `${half} ${fyLabel(fy)} (${half === "H1" ? "Apr–Sep" : "Oct–Mar"})`;
}

/** Where a cycle stands today: before its window, in it, past it (waiting for HR to close), or closed. */
export function cycleState(c: Pick<AppraisalCycle, "status" | "review_from" | "review_to">, today: string): "upcoming" | "open" | "ended" | "closed" {
  if (c.status === "closed") return "closed";
  if (today < c.review_from) return "upcoming";
  return today > c.review_to ? "ended" : "open";
}

export const CYCLE_STATE = {
  upcoming: { label: "Scheduled", tone: "neutral" },
  open: { label: "Reviews open", tone: "success" },
  ended: { label: "Window ended", tone: "warning" },
  closed: { label: "Closed", tone: "badge" },
} as const;

/** The default names of ratings 1–5 (mirrors the rating_labels default in 0028). */
export const DEFAULT_RATING_LABELS = ["Needs improvement", "Below expectations", "Meets expectations", "Exceeds expectations", "Outstanding"];

/** The cycle's name for a 1–5 rating, falling back to the default name. */
export function ratingLabel(labels: string[] | null | undefined, rating: number): string {
  return labels?.[rating - 1] || DEFAULT_RATING_LABELS[rating - 1] || String(rating);
}

/** "Everyone" or "Engineering and Product" / "Design, Engineering and Product". */
export function participantsLabel(departments: string[] | null): string {
  if (!departments || departments.length === 0) return "Everyone";
  if (departments.length === 1) return departments[0]!;
  return `${departments.slice(0, -1).join(", ")} and ${departments[departments.length - 1]}`;
}

/**
 * Whether a person takes part in a cycle (mirrors is_appraisal_participant in 0028): not the
 * super-admin account, joined (with a joining date on record) by the end of the half, and in one of the departments if HR picked some.
 */
export function inCycle(
  cycle: Pick<AppraisalCycle, "fy_start" | "half" | "departments">,
  person: { role: string; joining_date: string | null; department: string | null },
): boolean {
  if (person.role === "super_admin") return false;
  // No joining date on record: the database leaves them out too (null <= date is not true).
  if (!person.joining_date || person.joining_date > halfPeriod(cycle.fy_start, cycle.half).to) return false;
  return !cycle.departments || (person.department !== null && cycle.departments.includes(person.department));
}

/** Validates HR's five rating names: each 1–40 characters after trimming. */
export function parseRatingLabels(raw: string[]): { ok: true; labels: string[] } | { ok: false; error: string } {
  const labels = raw.map((l) => l.trim());
  if (labels.length !== 5 || labels.some((l) => l.length === 0 || l.length > 40)) {
    return { ok: false, error: "Name all five rating levels (up to 40 characters each)." };
  }
  return { ok: true, labels };
}

/** Validates a review form (mirrors submit_self_review / submit_manager_review). */
export function parseReview(rating: string, comment: string): { ok: true; rating: number; comment: string } | { ok: false; error: string } {
  const r = Number(rating);
  if (!rating || !Number.isInteger(r) || r < 1 || r > 5) return { ok: false, error: "Pick a rating from 1 to 5." };
  const text = comment.trim();
  if (text.length < 10) return { ok: false, error: "Write a few lines (at least 10 characters)." };
  if (text.length > 2000) return { ok: false, error: "Keep it under 2,000 characters." };
  return { ok: true, rating: r, comment: text };
}

/** Last day of a review window that starts on `from`: a week (7 days) or a month (to the day before the same date next month, at most 31 days). */
export function windowEnd(from: string, length: "week" | "month"): string {
  const d = new Date(`${from}T00:00:00Z`);
  if (length === "week") d.setUTCDate(d.getUTCDate() + 6);
  else {
    const start = d.getTime();
    d.setUTCMonth(d.getUTCMonth() + 1);
    d.setUTCDate(d.getUTCDate() - 1);
    if ((d.getTime() - start) / 86_400_000 > 30) d.setTime(start + 30 * 86_400_000);
  }
  return d.toISOString().slice(0, 10);
}

/** The financial-year halves HR can schedule from today: the one just ended, this one and the next. */
export function schedulableHalves(today: string): { fy: number; half: FyHalf }[] {
  const now = fyHalfOf(today);
  const prev = now.half === "H1" ? { fy: now.fy - 1, half: "H2" as const } : { fy: now.fy, half: "H1" as const };
  const next = now.half === "H1" ? { fy: now.fy, half: "H2" as const } : { fy: now.fy + 1, half: "H1" as const };
  return [prev, now, next];
}

/** "Team player ×3, Bright idea ×1", most-given first, for the evidence summary. */
export function summariseBadges(awards: { badge_name: string; icon: BadgeIcon }[]): { name: string; icon: BadgeIcon; count: number }[] {
  const byName = new Map<string, { name: string; icon: BadgeIcon; count: number }>();
  for (const a of awards) {
    const row = byName.get(a.badge_name) ?? { name: a.badge_name, icon: a.icon, count: 0 };
    row.count += 1;
    byName.set(a.badge_name, row);
  }
  return [...byName.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

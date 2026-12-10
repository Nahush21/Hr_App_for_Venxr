// Appraisal evidence (decision-log #22): badges received in the review period.
import type { BadgeIcon } from "./badges";

/** The review period is a calendar year; `?year=` picks one, defaulting to this year. Never a future year. */
export function appraisalPeriod(yearParam: string | undefined, today: string): { year: number; from: string; to: string } {
  const thisYear = Number(today.slice(0, 4));
  const asked = Number(yearParam);
  const year = Number.isInteger(asked) && asked >= 2000 && asked <= thisYear ? asked : thisYear;
  return { year, from: `${year}-01-01`, to: `${year}-12-31` };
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

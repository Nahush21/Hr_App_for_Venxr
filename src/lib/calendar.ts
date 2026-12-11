/** A month laid out Monday-first, as weeks of 7 cells (null = padding before day 1 / after the last day). */
export function monthGrid(year: number, month: number): (string | null)[][] {
  const pad = (n: number) => String(n).padStart(2, "0");
  const first = new Date(Date.UTC(year, month - 1, 1));
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const lead = (first.getUTCDay() + 6) % 7; // Monday = 0

  const cells: (string | null)[] = Array.from({ length: lead }, () => null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(`${year}-${pad(month)}-${pad(d)}`);
  while (cells.length % 7 !== 0) cells.push(null);

  const weeks: (string | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

/** First and last date of the month containing `day` (YYYY-MM-DD). */
export function monthBounds(day: string): { year: number; month: number; from: string; to: string } {
  const [year, month] = day.split("-").map(Number) as [number, number];
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const mm = String(month).padStart(2, "0");
  return { year, month, from: `${year}-${mm}-01`, to: `${year}-${mm}-${String(last).padStart(2, "0")}` };
}

/** "December 2026". */
export function monthTitle(year: number, month: number): string {
  return new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(year, month - 1, 1)));
}

export type DayStatusTone = "success" | "warning" | "danger" | "neutral" | "badge";

/** One-line summary of a calendar day for the day panel ("On leave", "Present", "Missed punch"…). */
export function dayStatus(
  day: string,
  today: string,
  detail?: {
    requests: { kind: "leave" | "wfh"; status: "approved" | "pending"; half: "first" | "second" | null }[];
    sessions: { status: string }[];
    totalMinutes: number;
    holiday?: string | null;
  },
): { label: string; tone: DayStatusTone } {
  const reqs = detail?.requests ?? [];
  const leave = reqs.find((r) => r.kind === "leave" && r.status === "approved");
  const wfh = reqs.find((r) => r.kind === "wfh" && r.status === "approved");
  const weekend = [0, 6].includes(new Date(`${day}T00:00:00Z`).getUTCDay());
  const sessions = detail?.sessions ?? [];

  if (leave && !leave.half) return { label: "On leave", tone: "badge" };
  if (sessions.some((s) => s.status === "missed_punch")) return { label: "Missed punch", tone: "danger" };
  if (sessions.some((s) => s.status === "open")) return { label: "Checked in now", tone: "success" };
  if (sessions.some((s) => s.status === "regularised")) return { label: "Regularised", tone: "success" };
  if ((detail?.totalMinutes ?? 0) > 0) return { label: wfh ? "Worked from home" : "Present", tone: "success" };
  if (leave) return { label: "Half-day leave", tone: "badge" };
  if (wfh) return { label: day > today ? "WFH planned" : "WFH", tone: "badge" };
  if (reqs.some((r) => r.status === "pending")) return { label: "Request pending", tone: "warning" };
  if (detail?.holiday) return { label: `Holiday · ${detail.holiday}`, tone: "neutral" };
  if (weekend) return { label: "Weekend", tone: "neutral" };
  if (day > today) return { label: "Upcoming", tone: "neutral" };
  if (day === today) return { label: "Not checked in yet", tone: "warning" };
  return { label: "No check-in", tone: "danger" };
}

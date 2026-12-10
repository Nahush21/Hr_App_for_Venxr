import { formatDistance } from "./geo";

export type AttendanceStatus = "open" | "closed" | "missed_punch" | "regularised";

export type Session = {
  id: string;
  work_date: string;
  mode: "office" | "wfh";
  check_in_at: string;
  check_out_at: string | null;
  status: AttendanceStatus;
  minutes: number;
  office_name?: string | null;
  auto_checked_out?: boolean;
};

export type CheckResult = {
  ok: boolean;
  code: string;
  message?: string;
  office_name?: string;
  distance_m?: number;
  accuracy_m?: number;
  minutes?: number;
  today_minutes?: number;
};

/** Minutes worked: closed sessions plus the running one (missed punches count 0). */
export function workedMinutes(sessions: Session[], now: Date = new Date()): number {
  return sessions.reduce((total, s) => {
    if (s.status === "open") return total + Math.max(0, Math.floor((now.getTime() - Date.parse(s.check_in_at)) / 60000));
    if (s.status === "closed" || s.status === "regularised") return total + s.minutes;
    return total;
  }, 0);
}

/** 125 → "2:05" (hours:minutes, as the brief asks). */
export function formatHm(minutes: number): string {
  const m = Math.max(0, Math.floor(minutes));
  return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`;
}

/** A full working day, for the progress ring and "Out by" time on the check-in card. */
export const WORKDAY_MINUTES = 9 * 60;

/** "4h 32m", "9h", "22m". */
export function formatDuration(minutes: number): string {
  const m = Math.max(0, Math.floor(minutes));
  const h = Math.floor(m / 60);
  const rest = m % 60;
  if (h === 0) return `${rest}m`;
  return rest === 0 ? `${h}h` : `${h}h ${rest}m`;
}

/** Share of the working day done, 0–1 (capped at a full day). */
export function dayProgress(minutes: number): number {
  return Math.min(Math.max(minutes, 0) / WORKDAY_MINUTES, 1);
}

/** What to tell the user after a check-in or check-out attempt. */
export function checkResultMessage(r: CheckResult): string {
  switch (r.code) {
    case "office":
      return `Checked in at ${r.office_name}.`;
    case "wfh":
      return "Checked in — working from home today.";
    case "closed":
      return `Checked out. ${formatHm(r.minutes ?? 0)} this session, ${formatHm(r.today_minutes ?? 0)} today.`;
    case "outside":
      return `You're ${formatDistance(r.distance_m ?? 0)} from ${r.office_name}. Check in when you're at the office, or request WFH.`;
    case "accuracy":
      return `Location is only accurate to ${r.accuracy_m} m (needs 100 m or better). Move near a window and try again.`;
    default:
      return r.message ?? "Something went wrong. Try again.";
  }
}

// Team views: labels, counts and the CSV export. The database decides who is in scope.
import { formatHm } from "./attendance";

export type TeamStatus = "in_office" | "wfh" | "missed_punch" | "on_leave" | "not_checked_in";

export type TeamRow = {
  employee_id: string;
  full_name: string;
  email: string;
  photo_url: string | null;
  designation: string | null;
  department: string | null;
  manager_name: string | null;
  first_in: string | null;
  last_out: string | null;
  minutes: number;
  checked_in: boolean;
  status: TeamStatus;
  leave_portion: number;
  wfh_approved: boolean;
};

export const TEAM_STATUS: Record<TeamStatus, { label: string; tone: "success" | "badge" | "danger" | "warning" | "neutral" }> = {
  in_office: { label: "In office", tone: "success" },
  wfh: { label: "WFH", tone: "badge" },
  on_leave: { label: "On leave", tone: "warning" },
  missed_punch: { label: "Missed punch", tone: "danger" },
  not_checked_in: { label: "Not checked in", tone: "neutral" },
};

export const STATUS_ORDER: TeamStatus[] = ["in_office", "wfh", "on_leave", "missed_punch", "not_checked_in"];

export function countByStatus(rows: Pick<TeamRow, "status">[]): Record<TeamStatus, number> {
  const out = Object.fromEntries(STATUS_ORDER.map((s) => [s, 0])) as Record<TeamStatus, number>;
  for (const r of rows) out[r.status]++;
  return out;
}

const timeIst = (iso: string | null) =>
  iso ? new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata" }).format(new Date(iso)) : "";

/** RFC 4180 field: quote when needed, double inner quotes; neutralise spreadsheet formulas. */
export function csvField(value: string | number | null | undefined): string {
  let s = value === null || value === undefined ? "" : String(value);
  if (/^[=+\-@]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function teamCsv(rows: TeamRow[], date: string): string {
  const header = ["Name", "Email", "Department", "Manager", "Date", "First in", "Last out", "Hours (h:mm)", "Minutes", "Status", "Note"];
  const lines = rows.map((r) =>
    [
      r.full_name,
      r.email,
      r.department,
      r.manager_name,
      date,
      timeIst(r.first_in),
      r.checked_in ? "still in" : timeIst(r.last_out),
      formatHm(r.minutes),
      r.minutes,
      TEAM_STATUS[r.status].label,
      [r.leave_portion === 0.5 ? "Half-day leave" : "", r.wfh_approved && r.status !== "wfh" ? "Approved WFH" : ""].filter(Boolean).join("; "),
    ]
      .map(csvField)
      .join(","),
  );
  // BOM so Excel opens UTF-8 names correctly.
  return "﻿" + [header.join(","), ...lines].join("\r\n") + "\r\n";
}

export function isIsoDate(s: string | undefined): s is string {
  return !!s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`)) && new Date(`${s}T00:00:00Z`).toISOString().startsWith(s);
}

/** "2026-12" ± n months. */
export function shiftMonth(month: string, n: number): string {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return d.toISOString().slice(0, 7);
}

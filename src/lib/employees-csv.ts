// Parses and validates the HR employee sheet. Shared by scripts/import-employees.ts
// and (later) the admin CSV upload, so both apply exactly the same rules.

export const ROLES = ["super_admin", "admin", "hr_exec", "manager", "employee"] as const;
export type Role = (typeof ROLES)[number];

export const CSV_COLUMNS = [
  "email",
  "full_name",
  "designation",
  "department",
  "manager_email",
  "role",
  "joining_date",
  "phone",
] as const;

export type EmployeeRow = {
  email: string;
  full_name: string;
  designation: string | null;
  department: string | null;
  manager_email: string | null;
  role: Role;
  joining_date: string | null;
  phone: string | null;
};

export type ParseResult = { rows: EmployeeRow[]; errors: string[] };

/** Minimal RFC 4180 reader: quoted fields, escaped quotes, CRLF. */
export function readCsv(text: string): string[][] {
  const records: string[][] = [];
  let field = "";
  let record: string[] = [];
  let quoted = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        quoted = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      quoted = true;
    } else if (ch === ",") {
      record.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      record.push(field);
      records.push(record);
      record = [];
      field = "";
    } else {
      field += ch;
    }
  }
  if (field !== "" || record.length > 0) {
    record.push(field);
    records.push(record);
  }
  return records.filter((r) => r.some((c) => c.trim() !== ""));
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function isRealDate(value: string): boolean {
  if (!DATE_RE.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(value);
}

/**
 * Validates the sheet as a whole: required columns, unique emails, managers that
 * exist (in the sheet or in `existingEmails`), no reporting cycles.
 * A blank role becomes "manager" if someone reports to the person, else "employee".
 */
/** Heading names accepted for each column, compared ignoring case, spaces and underscores. */
export const COLUMN_ALIASES: Record<(typeof CSV_COLUMNS)[number], string[]> = {
  email: ["email", "email id", "email address", "work email", "e-mail", "mail id", "official email"],
  full_name: ["full_name", "full name", "name", "employee name", "employee details", "employee"],
  designation: ["designation", "title", "job title", "role title", "position"],
  department: ["department", "depatment", "dept", "team"],
  manager_email: ["manager_email", "manager email", "manager", "reporting manager", "reports to", "reporting to"],
  role: ["role", "app role", "access"],
  joining_date: ["joining_date", "joining date", "date of joining", "doj", "start date"],
  phone: ["phone", "phone number", "mobile", "mobile number", "contact number"],
};

const normalise = (h: string) => h.trim().toLowerCase().replace(/[_\s]+/g, " ");
const ALIAS_TO_COLUMN = new Map(
  Object.entries(COLUMN_ALIASES).flatMap(([col, names]) => names.map((n) => [normalise(n), col] as const)),
);

/** The app column a sheet heading stands for, or the heading itself if it isn't one we know. */
export function columnFor(heading: string): string {
  return ALIAS_TO_COLUMN.get(normalise(heading)) ?? normalise(heading);
}

export function parseEmployeesCsv(text: string, existingEmails: string[] = []): ParseResult {
  const errors: string[] = [];
  if (text.startsWith("PK")) {
    return { rows: [], errors: ["That's an Excel file. In Excel use File → Save As → CSV (comma delimited), then upload the .csv."] };
  }
  const records = readCsv(text.replace(/^﻿/, ""));
  if (records.length === 0) return { rows: [], errors: ["The file is empty"] };

  // HR's own sheets often have a title row above the headings: use the first row that names both.
  const headerAt = records.slice(0, 10).findIndex((r) => {
    const h = r.map(columnFor);
    return h.includes("email") && h.includes("full_name");
  });
  if (headerAt === -1) {
    const h = records[0].map(columnFor);
    for (const col of ["email", "full_name"] as const) {
      if (!h.includes(col)) errors.push(`Missing required column "${col}" (e.g. "${COLUMN_ALIASES[col][1]}")`);
    }
    return { rows: [], errors };
  }
  const header = records[headerAt].map(columnFor);

  const col = (r: string[], name: string) => {
    const i = header.indexOf(name);
    const v = i === -1 ? "" : (r[i] ?? "").trim();
    return v === "" ? null : v;
  };

  const rows: EmployeeRow[] = [];
  const explicitRole = new Set<string>();
  const seen = new Set<string>();

  records.slice(headerAt + 1).forEach((r, idx) => {
    const line = headerAt + idx + 2;
    const email = col(r, "email")?.toLowerCase() ?? null;
    const fullName = col(r, "full_name");
    const managerEmail = col(r, "manager_email")?.toLowerCase() ?? null;
    const role = col(r, "role")?.toLowerCase() ?? null;
    const joining = col(r, "joining_date");

    if (!email || !EMAIL_RE.test(email)) {
      errors.push(`Line ${line}: invalid or missing email`);
      return;
    }
    if (seen.has(email)) errors.push(`Line ${line}: duplicate email ${email}`);
    seen.add(email);
    if (!fullName) errors.push(`Line ${line}: missing full_name`);
    if (managerEmail?.includes("@") && !EMAIL_RE.test(managerEmail)) {
      errors.push(`Line ${line}: invalid manager_email ${managerEmail}`);
    }
    if (managerEmail === email) errors.push(`Line ${line}: ${email} cannot be their own manager`);
    if (role && !(ROLES as readonly string[]).includes(role)) {
      errors.push(`Line ${line}: role must be one of ${ROLES.join(", ")}`);
    }
    if (joining && !isRealDate(joining)) {
      errors.push(`Line ${line}: joining_date must be YYYY-MM-DD`);
    }
    if (role) explicitRole.add(email);

    rows.push({
      email,
      full_name: fullName ?? "",
      designation: col(r, "designation"),
      department: col(r, "department"),
      manager_email: managerEmail,
      role: (role as Role) ?? "employee",
      joining_date: joining,
      phone: col(r, "phone"),
    });
  });

  // A manager given by name (no "@") is looked up among the people in the sheet.
  const emailByName = new Map<string, string | null>();
  for (const r of rows) {
    const key = r.full_name.trim().toLowerCase().replace(/\s+/g, " ");
    emailByName.set(key, emailByName.has(key) ? null : r.email); // null: two people share the name
  }
  for (const row of rows) {
    if (!row.manager_email || row.manager_email.includes("@")) continue;
    const found = emailByName.get(row.manager_email.trim().replace(/\s+/g, " "));
    if (found) {
      row.manager_email = found;
      if (found === row.email) errors.push(`${row.email} cannot be their own manager`);
    } else {
      errors.push(`${row.email}: manager "${row.manager_email}" ${found === null ? "matches two people" : "isn't in the sheet"}. Use their email instead`);
      row.manager_email = null;
    }
  }

  const known = new Set([...seen, ...existingEmails.map((e) => e.toLowerCase())]);
  for (const row of rows) {
    if (row.manager_email && !known.has(row.manager_email)) {
      errors.push(`${row.email}: manager ${row.manager_email} is not in the sheet or the app`);
    }
  }

  const managerOf = new Map(rows.map((r) => [r.email, r.manager_email]));
  for (const row of rows) {
    const visited = new Set<string>([row.email]);
    let next = managerOf.get(row.email);
    while (next) {
      if (visited.has(next)) {
        errors.push(`${row.email}: reporting line loops back (${[...visited].join(" → ")} → ${next})`);
        break;
      }
      visited.add(next);
      next = managerOf.get(next);
    }
  }

  const superAdmins = rows.filter((r) => r.role === "super_admin").map((r) => r.email);
  if (superAdmins.length > 1) {
    errors.push(`Only one super-admin is allowed; the sheet has ${superAdmins.length}: ${superAdmins.join(", ")}`);
  }

  const hasReports = new Set(rows.map((r) => r.manager_email).filter(Boolean));
  for (const row of rows) {
    if (!explicitRole.has(row.email) && hasReports.has(row.email)) row.role = "manager";
  }

  return { rows, errors };
}

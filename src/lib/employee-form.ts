// Validation for the Admin → Employees form. The database re-checks everything
// (unique email, reporting loops, who may grant HR-admin rights).
import { can, type Role } from "./roles";

export type EmployeeInput = {
  full_name: string;
  email: string;
  designation: string | null;
  department: string | null;
  manager_id: string | null;
  role: Role;
  joining_date: string | null;
  date_of_birth: string | null;
  phone: string | null;
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Roles each editor may assign. HR exec: employee/manager; HR admin and super-admin also HR admin and HR exec. */
export function assignableRoles(editor: Role): Role[] {
  return can(editor, "manageRoles") ? ["employee", "manager", "hr_exec", "admin"] : ["employee", "manager"];
}

export function parseEmployeeForm(raw: Record<string, unknown>, editor: Role): { value?: EmployeeInput; errors: string[] } {
  const text = (k: string) => {
    const v = String(raw[k] ?? "").trim();
    return v === "" ? null : v;
  };
  const errors: string[] = [];
  const full_name = text("full_name");
  const email = text("email")?.toLowerCase() ?? null;
  const manager_id = text("manager_id");
  const role = (text("role") ?? "employee") as Role;
  const joining_date = text("joining_date");
  const date_of_birth = text("date_of_birth");
  const phone = text("phone");

  if (!full_name) errors.push("Enter the person's full name.");
  else if (full_name.length > 100) errors.push("Keep the name under 100 characters.");
  if (!email || !EMAIL_RE.test(email)) errors.push("Enter a valid work email.");
  if (manager_id && !UUID_RE.test(manager_id)) errors.push("Pick the manager from the list.");
  if (!assignableRoles(editor).includes(role)) errors.push("You can't give that role.");
  if (joining_date && (!/^\d{4}-\d{2}-\d{2}$/.test(joining_date) || Number.isNaN(Date.parse(joining_date)))) {
    errors.push("Joining date must be a real date.");
  }
  if (date_of_birth && (!/^\d{4}-\d{2}-\d{2}$/.test(date_of_birth) || Number.isNaN(Date.parse(date_of_birth)))) {
    errors.push("Birthday must be a real date.");
  }
  if (phone && !/^[+\d][\d\s-]{6,19}$/.test(phone)) errors.push("Phone can contain digits, spaces, dashes and a leading +.");

  if (errors.length) return { errors };
  return {
    value: { full_name: full_name!, email: email!, designation: text("designation"), department: text("department"), manager_id, role, joining_date, date_of_birth, phone },
    errors,
  };
}

/** Turns database errors into something HR can act on. */
export function friendlyDbError(message: string, code?: string): string {
  if (code === "23505" || /duplicate key.*email/i.test(message)) return "Someone with this email is already in the app.";
  if (/employees_one_super_admin/.test(message)) return "There can only be one super-admin.";
  return message;
}

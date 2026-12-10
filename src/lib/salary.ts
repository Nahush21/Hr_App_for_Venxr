import { istDate } from "./format";
import { can, type Role } from "./roles";

export type EmployeeSalary = {
  employee_id: string;
  monthly_ctc: number;
  basic_pay: number;
  hra: number;
  allowances: number;
  deductions: number;
  updated_by: string | null;
  updated_at: string;
};

export type Payslip = {
  id: string;
  employee_id: string;
  pay_month: string; // YYYY-MM
  gross_pay: number;
  deductions: number;
  net_pay: number;
  paid_on: string | null;
  notes: string | null;
  created_by: string | null;
  created_at: string;
};

/** Day of month (1..31) in IST, from a Date or YYYY-MM-DD string. */
export function istDayOfMonth(dateOrYmd?: Date | string): number {
  const ymd = typeof dateOrYmd === "string" ? dateOrYmd : istDate(dateOrYmd);
  return Number(ymd.slice(8, 10));
}

/** Employees can view their own salary & payslips between the 25th and 5th (inclusive) IST. */
export function isPayslipWindowOpen(dateOrYmd?: Date | string): boolean {
  const day = istDayOfMonth(dateOrYmd);
  return day >= 25 || day <= 5;
}

/**
 * Super-admin and HR (`admin`) can view any employee's salary & payslips any day.
 * Employees (and managers on their own profile) only see their own between 25th and 5th IST.
 */
export function canViewSalaryAndPayslips(
  viewerRole: Role,
  viewerId: string,
  targetEmployeeId: string,
  dateOrYmd?: Date | string,
): boolean {
  if (can(viewerRole, "manageEmployees")) return true;
  if (viewerId !== targetEmployeeId) return false;
  return isPayslipWindowOpen(dateOrYmd);
}

export function grossMonthlySalary(
  s: Pick<EmployeeSalary, "monthly_ctc" | "basic_pay" | "hra" | "allowances">,
): number {
  const breakdown = Number(s.basic_pay) + Number(s.hra) + Number(s.allowances);
  return breakdown > 0 ? breakdown : Number(s.monthly_ctc);
}

export function netMonthlySalary(
  s: Pick<EmployeeSalary, "monthly_ctc" | "basic_pay" | "hra" | "allowances" | "deductions">,
): number {
  return Math.max(0, grossMonthlySalary(s) - Number(s.deductions));
}

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

export function formatPayMonth(payMonth: string): string {
  const [y, m] = payMonth.split("-");
  const idx = Number(m) - 1;
  if (!y || idx < 0 || idx > 11 || Number.isNaN(idx)) return payMonth;
  return `${MONTH_NAMES[idx]} ${y}`;
}

export function parseNonNegativeMoney(raw: FormDataEntryValue | string | null | undefined): number | null {
  const s = String(raw ?? "").trim();
  if (!s) return 0;
  const n = Number(s);
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.round(n * 100) / 100;
}

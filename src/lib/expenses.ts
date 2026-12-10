// Expense claims (M5): labels, money formatting, input parsing and the HR CSV.
// The database (0013_expenses.sql) enforces every rule; these only help the screens.
import { csvField } from "./team";

export type ExpenseCategory = "travel" | "client_meeting" | "meals" | "supplies" | "internet_phone" | "other";
export type ExpenseStatus = "submitted" | "approved" | "rejected" | "paid" | "cancelled";

export const CATEGORY_LABEL: Record<ExpenseCategory, string> = {
  travel: "Travel",
  client_meeting: "Client meeting",
  meals: "Meals",
  supplies: "Supplies",
  internet_phone: "Internet / phone",
  other: "Other",
};

export const EXPENSE_STATUS: Record<ExpenseStatus, { label: string; tone: "warning" | "success" | "danger" | "neutral" | "badge" }> = {
  submitted: { label: "Submitted", tone: "warning" },
  approved: { label: "Approved", tone: "badge" },
  paid: { label: "Paid", tone: "success" },
  rejected: { label: "Rejected", tone: "danger" },
  cancelled: { label: "Cancelled", tone: "neutral" },
};

export const MAX_AMOUNT = 200000;
export const MAX_AGE_DAYS = 90;

/** ₹1,23,456.50 (Indian digit grouping). */
export function formatInr(amount: number): string {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: amount % 1 ? 2 : 0, maximumFractionDigits: 2 }).format(amount);
}

/** Reads "1,250.50", "₹ 1250" or "1250,5" (comma decimals) into rupees. */
export function parseAmount(raw: string): { ok: true; value: number } | { ok: false; error: string } {
  let s = raw.replace(/[₹\s]/g, "");
  if (/^\d+,\d{1,2}$/.test(s)) s = s.replace(",", "."); // comma used as the decimal mark
  s = s.replace(/,/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return { ok: false, error: "Enter the amount in rupees, e.g. 450 or 450.50." };
  const value = Number(s);
  if (value <= 0) return { ok: false, error: "The amount must be more than ₹0." };
  if (value > MAX_AMOUNT) return { ok: false, error: `Claims over ${formatInr(MAX_AMOUNT)} need HR directly.` };
  return { ok: true, value };
}

/** Progress for the tracker: which of Submitted → Approved → Paid are done. */
export function trackerSteps(status: ExpenseStatus): { label: string; state: "done" | "current" | "todo" | "stopped" }[] {
  const order: ExpenseStatus[] = ["submitted", "approved", "paid"];
  if (status === "rejected" || status === "cancelled") {
    return [
      { label: "Submitted", state: "done" },
      { label: EXPENSE_STATUS[status].label, state: "stopped" },
    ];
  }
  const at = order.indexOf(status);
  return order.map((s, i) => ({ label: EXPENSE_STATUS[s].label, state: i < at || status === "paid" ? "done" : i === at ? "current" : "todo" }));
}

export type ExpenseExportRow = {
  employee_name: string;
  email: string;
  department: string | null;
  category: ExpenseCategory;
  amount: number;
  expense_date: string;
  description: string;
  status: ExpenseStatus;
  decided_by: string | null;
  paid_at: string | null;
  payment_reference: string | null;
};

export function expensesCsv(rows: ExpenseExportRow[]): string {
  const header = ["Name", "Email", "Department", "Date", "Category", "Amount (INR)", "Description", "Status", "Approved/decided by", "Paid on", "Payment reference"];
  const lines = rows.map((r) =>
    [
      r.employee_name,
      r.email,
      r.department,
      r.expense_date,
      CATEGORY_LABEL[r.category],
      Number(r.amount).toFixed(2),
      r.description,
      EXPENSE_STATUS[r.status].label,
      r.decided_by,
      r.paid_at ? r.paid_at.slice(0, 10) : "",
      r.payment_reference,
    ]
      .map(csvField)
      .join(","),
  );
  return "﻿" + [header.join(","), ...lines].join("\r\n") + "\r\n";
}

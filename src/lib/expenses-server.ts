import "server-only";
import type { ExpenseCategory, ExpenseStatus } from "./expenses";
import { createClient } from "./supabase/server";

export type ExpenseRow = {
  id: string;
  employee_id: string;
  category: ExpenseCategory;
  amount: number;
  expense_date: string;
  description: string;
  receipt_path: string;
  status: ExpenseStatus;
  decision_comment: string | null;
  decided_at: string | null;
  paid_at: string | null;
  payment_reference: string | null;
  created_at: string;
  employee: { full_name: string; email: string; department: string | null; photo_url: string | null } | null;
  decider: { full_name: string } | null;
  payer: { full_name: string } | null;
};

export const EXPENSE_COLUMNS =
  "id,employee_id,category,amount,expense_date,description,receipt_path,status,decision_comment,decided_at,paid_at,payment_reference,created_at," +
  "employee:employees!expense_claims_employee_id_fkey(full_name,email,department,photo_url)," +
  "decider:employees!expense_claims_decided_by_fkey(full_name)," +
  "payer:employees!expense_claims_paid_by_fkey(full_name)";

export async function getMyExpenses(employeeId: string, limit = 30) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("expense_claims")
    .select(EXPENSE_COLUMNS)
    .eq("employee_id", employeeId)
    .order("created_at", { ascending: false })
    .limit(limit)
    .returns<ExpenseRow[]>();
  return data ?? [];
}

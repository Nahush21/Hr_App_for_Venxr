import { createClient } from "./supabase/server";
import type { EmployeeSalary, Payslip } from "./salary";

export type CompensationData = {
  salary: EmployeeSalary | null;
  payslips: Payslip[];
};

const EMPTY_COMPENSATION: CompensationData = { salary: null, payslips: [] };

export async function getEmployeeCompensation(employeeId: string): Promise<CompensationData> {
  const sb = await createClient();
  if (!sb) return EMPTY_COMPENSATION;

  const [{ data: salary }, { data: payslips }] = await Promise.all([
    sb
      .from("employee_salaries")
      .select("employee_id, monthly_ctc, basic_pay, hra, allowances, deductions, updated_by, updated_at")
      .eq("employee_id", employeeId)
      .maybeSingle(),
    sb
      .from("payslips")
      .select("id, employee_id, pay_month, gross_pay, deductions, net_pay, paid_on, notes, created_by, created_at")
      .eq("employee_id", employeeId)
      .order("pay_month", { ascending: false })
      .limit(24)
      .returns<Payslip[]>(),
  ]);

  return {
    salary: salary
      ? {
          employee_id: salary.employee_id,
          monthly_ctc: Number(salary.monthly_ctc),
          basic_pay: Number(salary.basic_pay),
          hra: Number(salary.hra),
          allowances: Number(salary.allowances),
          deductions: Number(salary.deductions),
          updated_by: salary.updated_by,
          updated_at: salary.updated_at,
        }
      : null,
    payslips: (payslips ?? []).map((p) => ({
      id: p.id,
      employee_id: p.employee_id,
      pay_month: p.pay_month,
      gross_pay: Number(p.gross_pay),
      deductions: Number(p.deductions),
      net_pay: Number(p.net_pay),
      paid_on: p.paid_on,
      notes: p.notes,
      created_by: p.created_by,
      created_at: p.created_at,
    })),
  };
}

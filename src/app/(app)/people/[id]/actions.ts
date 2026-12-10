"use server";

import { revalidatePath } from "next/cache";
import { issueTempPassword } from "@/lib/accounts";
import { can } from "@/lib/roles";
import { parseNonNegativeMoney } from "@/lib/salary";
import { requireEmployee } from "@/lib/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type ResetState = { password: string | null; error: string | null };

// Uses the service-role key, so every permission is checked here first:
// admins reset staff; only a super-admin resets a super-admin; nobody resets themselves here.
export async function resetPassword(_prev: ResetState, form: FormData): Promise<ResetState> {
  const me = await requireEmployee();
  if (!can(me.role, "manageEmployees")) return { password: null, error: "Only HR or a super-admin can reset passwords." };

  const admin = createAdminClient();
  const { data: target } = await admin
    .from("employees")
    .select("id,email,role,auth_user_id,active")
    .eq("id", String(form.get("employeeId")))
    .maybeSingle();
  if (!target || !target.active) return { password: null, error: "Employee not found." };
  if (target.id === me.id) return { password: null, error: "Use Me → Change password for your own account." };
  if (target.role === "super_admin" && me.role !== "super_admin") {
    return { password: null, error: "Only a super-admin can reset a super-admin's password." };
  }

  try {
    const password = await issueTempPassword(admin, target);
    await admin.from("audit_log").insert({
      actor_id: me.id,
      action: "reset_password",
      entity: "auth",
      entity_id: target.id,
      details: { email: target.email },
    });
    return { password, error: null };
  } catch (err) {
    return { password: null, error: `Couldn't reset: ${(err as Error).message}` };
  }
}

export type SalaryActionState = { ok: boolean; error: string | null; message?: string };

export async function saveEmployeeSalary(_prev: SalaryActionState, form: FormData): Promise<SalaryActionState> {
  const me = await requireEmployee();
  if (!can(me.role, "manageEmployees")) {
    return { ok: false, error: "Only HR or a super-admin can manage salaries." };
  }

  const employeeId = String(form.get("employeeId") ?? "").trim();
  const basicPay = parseNonNegativeMoney(form.get("basicPay"));
  const hra = parseNonNegativeMoney(form.get("hra"));
  const allowances = parseNonNegativeMoney(form.get("allowances"));
  const deductions = parseNonNegativeMoney(form.get("deductions"));
  const monthlyCtcInput = parseNonNegativeMoney(form.get("monthlyCtc"));

  if (!employeeId) return { ok: false, error: "Employee is required." };
  if (basicPay === null || hra === null || allowances === null || deductions === null || monthlyCtcInput === null) {
    return { ok: false, error: "Enter valid non-negative salary amounts." };
  }

  const breakdownSum = Math.round((basicPay + hra + allowances) * 100) / 100;
  const monthlyCtc = monthlyCtcInput > 0 ? monthlyCtcInput : breakdownSum;

  const sb = await createClient();
  if (!sb) return { ok: false, error: "Database connection unavailable." };

  const { error } = await sb.from("employee_salaries").upsert(
    {
      employee_id: employeeId,
      monthly_ctc: monthlyCtc,
      basic_pay: basicPay,
      hra,
      allowances,
      deductions,
      updated_by: me.id,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "employee_id" },
  );

  if (error) return { ok: false, error: error.message };

  revalidatePath(`/people/${employeeId}`);
  revalidatePath("/me");
  return { ok: true, error: null, message: "Salary details saved." };
}

export async function recordPayslip(_prev: SalaryActionState, form: FormData): Promise<SalaryActionState> {
  const me = await requireEmployee();
  if (!can(me.role, "manageEmployees")) {
    return { ok: false, error: "Only HR or a super-admin can issue payslips." };
  }

  const employeeId = String(form.get("employeeId") ?? "").trim();
  const payMonth = String(form.get("payMonth") ?? "").trim();
  const grossPay = parseNonNegativeMoney(form.get("grossPay"));
  const deductions = parseNonNegativeMoney(form.get("deductions"));
  const paidOnRaw = String(form.get("paidOn") ?? "").trim();
  const notesRaw = String(form.get("notes") ?? "").trim();

  if (!employeeId) return { ok: false, error: "Employee is required." };
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(payMonth)) {
    return { ok: false, error: "Choose a valid pay month (YYYY-MM)." };
  }
  if (grossPay === null || deductions === null) {
    return { ok: false, error: "Enter valid non-negative pay amounts." };
  }
  if (paidOnRaw && !/^\d{4}-\d{2}-\d{2}$/.test(paidOnRaw)) {
    return { ok: false, error: "Paid date must be YYYY-MM-DD." };
  }

  const netPay = Math.max(0, Math.round((grossPay - deductions) * 100) / 100);
  const sb = await createClient();
  if (!sb) return { ok: false, error: "Database connection unavailable." };

  const { error } = await sb.from("payslips").upsert(
    {
      employee_id: employeeId,
      pay_month: payMonth,
      gross_pay: grossPay,
      deductions,
      net_pay: netPay,
      paid_on: paidOnRaw || null,
      notes: notesRaw || null,
      created_by: me.id,
    },
    { onConflict: "employee_id,pay_month" },
  );

  if (error) return { ok: false, error: error.message };

  revalidatePath(`/people/${employeeId}`);
  revalidatePath("/me");
  return { ok: true, error: null, message: "Payslip saved." };
}

import { NextResponse, type NextRequest } from "next/server";
import { expensesCsv, type ExpenseExportRow } from "@/lib/expenses";
import { readFilters } from "@/lib/expenses-filter";
import { EXPENSE_COLUMNS, type ExpenseRow } from "@/lib/expenses-server";
import { can } from "@/lib/roles";
import { createClient } from "@/lib/supabase/server";
import type { Employee } from "@/lib/types";

// GET /expenses/export.csv?month=YYYY-MM&status=… — HR / Finance only.
export async function GET(request: NextRequest) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims.sub) return new NextResponse("Sign in first.", { status: 401 });
  const { data: me } = await supabase.from("employees").select("role").eq("auth_user_id", auth.claims.sub).eq("active", true).maybeSingle<Pick<Employee, "role">>();
  if (!me || !can(me.role, "manageEmployees")) return new NextResponse("Only HR / Finance can export claims.", { status: 403 });

  const { month, status, from, to } = readFilters(Object.fromEntries(request.nextUrl.searchParams));
  let query = supabase.from("expense_claims").select(EXPENSE_COLUMNS).gte("expense_date", from).lt("expense_date", to).order("expense_date");
  if (status !== "all") query = query.eq("status", status);
  const { data, error } = await query.returns<ExpenseRow[]>();
  if (error) return new NextResponse(`Couldn't build the export: ${error.message}`, { status: 500 });

  const rows: ExpenseExportRow[] = (data ?? []).map((c) => ({
    employee_name: c.employee?.full_name ?? "",
    email: c.employee?.email ?? "",
    department: c.employee?.department ?? null,
    category: c.category,
    amount: Number(c.amount),
    expense_date: c.expense_date,
    description: c.description,
    status: c.status,
    decided_by: c.decider?.full_name ?? null,
    paid_at: c.paid_at,
    payment_reference: c.payment_reference,
  }));
  return new NextResponse(expensesCsv(rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="venxr-expenses-${month}${status === "all" ? "" : `-${status}`}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}

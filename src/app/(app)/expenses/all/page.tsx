import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronLeft, ChevronRight, Download } from "lucide-react";
import { ExpenseList } from "@/components/expense-list";
import { Card, PageHeader } from "@/components/ui";
import { EXPENSE_STATUS, formatInr } from "@/lib/expenses";
import { readFilters, FILTER_STATUSES } from "@/lib/expenses-filter";
import { EXPENSE_COLUMNS, type ExpenseRow } from "@/lib/expenses-server";
import { monthName } from "@/lib/requests";
import { can } from "@/lib/roles";
import { requireEmployee } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { shiftMonth } from "@/lib/team";

export default async function AllExpensesPage({ searchParams }: { searchParams: Promise<{ month?: string; status?: string }> }) {
  const me = await requireEmployee();
  if (!can(me.role, "manageEmployees")) redirect("/expenses");
  const { month, status, from, to } = readFilters(await searchParams);

  const supabase = await createClient();
  let query = supabase.from("expense_claims").select(EXPENSE_COLUMNS).gte("expense_date", from).lt("expense_date", to).order("expense_date", { ascending: false });
  if (status !== "all") query = query.eq("status", status);
  const [{ data }, { data: toPay }] = await Promise.all([
    query.returns<ExpenseRow[]>(),
    supabase.from("expense_claims").select(EXPENSE_COLUMNS).eq("status", "approved").order("decided_at").returns<ExpenseRow[]>(),
  ]);
  const claims = data ?? [];
  const total = (s: string) => claims.filter((c) => c.status === s).reduce((t, c) => t + Number(c.amount), 0);
  const qs = (m: string, s: string) => `/expenses/all?month=${m}&status=${s}`;

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="All expense claims" subtitle="HR / Finance: review, pay and export" />

      {(toPay ?? []).length > 0 && (
        <Card>
          <h2 className="mb-1 font-bold">
            To pay · {formatInr((toPay ?? []).reduce((t, c) => t + Number(c.amount), 0))}
          </h2>
          <ExpenseList claims={toPay ?? []} showEmployee />
        </Card>
      )}

      <Card>
        <div className="mb-2 flex items-center justify-between">
          <Link href={qs(shiftMonth(month, -1), status)} aria-label="Previous month" className="flex size-10 items-center justify-center rounded-full text-navy">
            <ChevronLeft className="size-5" strokeWidth={2} />
          </Link>
          <h2 className="font-bold">
            {monthName(month)} {month.slice(0, 4)}
          </h2>
          <Link href={qs(shiftMonth(month, 1), status)} aria-label="Next month" className="flex size-10 items-center justify-center rounded-full text-navy">
            <ChevronRight className="size-5" strokeWidth={2} />
          </Link>
        </div>
        <div className="mb-3 flex flex-wrap gap-1">
          {FILTER_STATUSES.map((s) => (
            <Link
              key={s}
              href={qs(month, s)}
              aria-current={status === s ? "page" : undefined}
              className={`rounded-full px-3 py-1 text-xs font-bold ${status === s ? "bg-navy text-white" : "bg-lavender text-navy"}`}
            >
              {s === "all" ? "All" : EXPENSE_STATUS[s].label}
            </Link>
          ))}
        </div>
        <dl className="mb-2 grid grid-cols-3 gap-2 text-center">
          {(["submitted", "approved", "paid"] as const).map((s) => (
            <div key={s} className="rounded-2xl bg-arctic px-2 py-2">
              <dt className="text-[11px] text-graphite/70">{EXPENSE_STATUS[s].label}</dt>
              <dd className="font-heading text-sm font-bold text-navy">{formatInr(total(s))}</dd>
            </div>
          ))}
        </dl>
        <a
          href={`/expenses/export.csv?month=${month}&status=${status}`}
          className="mb-2 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full border border-navy/30 bg-white px-6 text-sm font-bold text-navy"
        >
          <Download className="size-5" strokeWidth={2} /> Export CSV
        </a>
        {claims.length === 0 ? <p className="py-4 text-center text-sm text-graphite/70">No claims.</p> : <ExpenseList claims={claims} showEmployee />}
      </Card>
    </div>
  );
}

import Link from "next/link";
import { Receipt } from "lucide-react";
import { ExpenseList } from "@/components/expense-list";
import { NotBuilt } from "@/components/not-built";
import { RequestsTabs } from "@/components/requests-tabs";
import { Card, PageHeader } from "@/components/ui";
import { getMyExpenses } from "@/lib/expenses-server";
import { formatInr } from "@/lib/expenses";
import { getFeatureFlags, isVisible } from "@/lib/features";
import { can } from "@/lib/roles";
import { requireEmployee } from "@/lib/session";
import { ExpenseForm } from "./expense-form";

export default async function ExpensesPage() {
  const [me, flags] = await Promise.all([requireEmployee(), getFeatureFlags()]);
  const header = (
    <>
      <PageHeader title="Requests" subtitle="Leave, work from home and expenses" />
      <RequestsTabs current="expenses" flags={flags} role={me.role} />
    </>
  );

  if (!isVisible(flags, "expenses", me.role)) {
    return (
      <>
        {header}
        <NotBuilt
          icon={Receipt}
          title="Expense claims"
          module="M5"
          points={["Claim expenses with a receipt photo", "Your manager approves, then HR marks it paid", "Track it: Submitted → Approved → Paid"]}
          note="Being switched on soon."
        />
      </>
    );
  }

  const claims = await getMyExpenses(me.id);
  const owed = claims.filter((c) => c.status === "submitted" || c.status === "approved").reduce((t, c) => t + Number(c.amount), 0);

  return (
    <div className="flex flex-col gap-4">
      <div>{header}</div>
      {!flags.expenses && <p className="-mt-2 text-xs text-graphite/60">Hidden from staff until switched on in Admin.</p>}
      {can(me.role, "manageEmployees") && (
        <Link href="/expenses/all" className="rounded-2xl bg-lavender px-4 py-3 text-sm font-bold text-navy">
          HR: all claims, payments and CSV export →
        </Link>
      )}
      <Card>
        <h2 className="mb-3 font-bold">New claim</h2>
        <ExpenseForm employeeId={me.id} />
      </Card>
      <Card>
        <div className="mb-1 flex items-baseline justify-between">
          <h2 className="font-bold">My claims</h2>
          {owed > 0 && <span className="text-xs text-graphite/70">{formatInr(owed)} waiting to be paid</span>}
        </div>
        {claims.length === 0 ? <p className="py-4 text-sm text-graphite/70">No claims yet.</p> : <ExpenseList claims={claims} />}
      </Card>
    </div>
  );
}

import Link from "next/link";
import { ChevronRight, Receipt } from "lucide-react";
import { ExpenseList } from "@/components/expense-list";
import { RequestsTabs } from "@/components/requests-tabs";
import { SectionHero } from "@/components/section-hero";
import { Card, EmptyState } from "@/components/ui";
import { getMyExpenses } from "@/lib/expenses-server";
import { formatInr } from "@/lib/expenses";
import { getFeatureFlags, isVisible } from "@/lib/features";
import { unreadCount } from "@/lib/notifications-server";
import { badgeAction, can } from "@/lib/roles";
import { requireEmployee } from "@/lib/session";
import { redirect } from "next/navigation";
import { ExpenseForm } from "./expense-form";

export default async function ExpensesPage() {
  const [me, flags, unread] = await Promise.all([requireEmployee(), getFeatureFlags(), unreadCount()]);
  if (!isVisible(flags, "expenses", me.role)) redirect("/requests");
  if (me.role === "super_admin") redirect("/expenses/all");

  const requestsOn = isVisible(flags, "leave", me.role) || isVisible(flags, "wfh", me.role);
  const extras = {
    team: can(me.role, "viewTeam"),
    approvals: requestsOn && can(me.role, "approveRequests"),
    admin: can(me.role, "manageEmployees"),
    badges: isVisible(flags, "badges", me.role) && badgeAction(me.role),
  };

  const claims = await getMyExpenses(me.id);
  const owed = claims.filter((c) => c.status === "submitted" || c.status === "approved").reduce((t, c) => t + Number(c.amount), 0);

  return (
    <div className="flex flex-col gap-5 animate-fade-up">
      <SectionHero
        eyebrow="Reimbursements"
        title="New request"
        subtitle="Leave, work from home, and expense claims."
        user={{ name: me.full_name, photoUrl: me.photo_url }}
        unread={unread}
        extras={extras}
      />
      <RequestsTabs current="expenses" flags={flags} role={me.role} />

      {can(me.role, "manageEmployees") && (
        <Link
          href="/expenses/all"
          className="flex items-center justify-between rounded-2xl bg-lavender/80 px-4 py-3 text-xs font-bold text-navy ring-1 ring-periwinkle/60 transition-colors hover:bg-lavender sm:text-sm"
        >
          <span>HR: all claims, payments and CSV export</span>
          <ChevronRight className="size-4" strokeWidth={2} />
        </Link>
      )}

      <div className="flex flex-col gap-5 lg:grid lg:grid-cols-12 lg:items-start lg:gap-6">
        <div className="lg:col-span-7">
          <Card className="p-5 sm:p-6">
            <h2 className="mb-4 text-base font-bold">New claim</h2>
            <ExpenseForm employeeId={me.id} />
          </Card>
        </div>

        <div className="lg:col-span-5">
          <Card>
            <div className="mb-2 flex items-baseline justify-between gap-2">
              <h2 className="text-base font-bold">My claims</h2>
              {owed > 0 && <span className="text-xs font-semibold text-navy/70">{formatInr(owed)} waiting</span>}
            </div>
            {claims.length === 0 ? (
              <EmptyState icon={Receipt} title="No claims yet" subtitle="Submitted expense claims will appear here." />
            ) : (
              <ExpenseList claims={claims} />
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}

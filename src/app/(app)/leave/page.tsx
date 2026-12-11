import { redirect } from "next/navigation";
import { CalendarDays } from "lucide-react";
import { UpcomingHolidays } from "@/components/holiday-list";
import { RequestList } from "@/components/request-list";
import { RequestsTabs } from "@/components/requests-tabs";
import { SectionHero } from "@/components/section-hero";
import { Card, EmptyState } from "@/components/ui";
import { isVisible } from "@/lib/features";
import { istDate } from "@/lib/format";
import { requireFeature } from "@/lib/guards";
import { getHolidays } from "@/lib/holidays-server";
import { describeAccrual, formatDays, istYear } from "@/lib/leave";
import { unreadCount } from "@/lib/notifications-server";
import { getMyRequests } from "@/lib/requests-server";
import { badgeAction, can } from "@/lib/roles";
import { createClient } from "@/lib/supabase/server";
import { ApplyLeaveForm, type LeaveOption } from "./apply-leave-form";

type BalanceRow = {
  leave_type_id: string;
  entitled: number;
  used: number;
  remaining: number;
  leave_types: LeaveTypeInfo | LeaveTypeInfo[] | null;
};
type LeaveTypeInfo = { name: string; active: boolean; yearly_quota: number; accrual_days: number | null; accrual_worked_days: number | null };

const BARS = ["bg-sky", "bg-emerald", "bg-lilac", "bg-amber"];

export default async function LeavePage() {
  const { me, flags } = await requireFeature("leave");
  if (me.role === "super_admin") redirect("/approvals");
  const year = istYear();
  const supabase = await createClient();
  // Creates this year's balance on first visit (new joiner, new year) before reading it.
  await supabase.rpc("ensure_my_balances");
  const [{ data, error }, requests, unread, { data: workedData }, holidays] = await Promise.all([
    supabase
      .from("leave_balances")
      .select("leave_type_id,entitled,used,remaining,leave_types(name,active,yearly_quota,accrual_days,accrual_worked_days)")
      .eq("employee_id", me.id)
      .eq("year", year)
      .returns<BalanceRow[]>(),
    getMyRequests(me.id, "leave"),
    unreadCount(),
    supabase.rpc("my_worked_days", { p_year: year }),
    getHolidays(`${year - 1}-12-01`, `${year + 1}-12-31`),
  ]);
  const today = istDate();
  const worked = typeof workedData === "number" ? workedData : 0;

  const requestsOn = isVisible(flags, "leave", me.role) || isVisible(flags, "wfh", me.role);
  const extras = {
    team: can(me.role, "viewTeam"),
    approvals: requestsOn && can(me.role, "approveRequests"),
    admin: can(me.role, "manageEmployees"),
    badges: isVisible(flags, "badges", me.role) && badgeAction(me.role),
  };

  const balances = (data ?? [])
    .map((b) => ({ ...b, type: Array.isArray(b.leave_types) ? b.leave_types[0] : b.leave_types }))
    .filter((b) => b.type?.active)
    .sort((a, b) => a.type!.name.localeCompare(b.type!.name));

  const pendingByType = new Map<string, number>();
  for (const r of requests) {
    if (r.kind === "leave" && r.status === "pending" && r.start_date.startsWith(String(year))) {
      const key = balances.find((b) => b.type?.name === r.leave_type?.name)?.leave_type_id;
      if (key) pendingByType.set(key, (pendingByType.get(key) ?? 0) + Number(r.days));
    }
  }
  const options: LeaveOption[] = balances.map((b) => ({
    id: b.leave_type_id,
    name: b.type!.name,
    remaining: Number(b.remaining),
    pending: pendingByType.get(b.leave_type_id) ?? 0,
  }));

  return (
    <div className="flex flex-col gap-5 animate-fade-up">
      <SectionHero
        eyebrow="Time off"
        title="New request"
        subtitle="Apply for leave, request WFH, or submit an expense claim."
        user={{ name: me.full_name, photoUrl: me.photo_url }}
        unread={unread}
        extras={extras}
      />
      <RequestsTabs current="leave" flags={flags} role={me.role} />

      <div className="flex flex-col gap-5 lg:grid lg:grid-cols-12 lg:items-start lg:gap-6">
        <div className="lg:col-span-7">
          <Card className="p-5 sm:p-6">
            <ApplyLeaveForm options={options} holidays={holidays.map((h) => h.day)} />
          </Card>
        </div>

        <div className="flex flex-col gap-5 lg:col-span-5">
          <Card>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-bold">Leave balance</h2>
              <span className="rounded-full bg-lavender/80 px-2.5 py-0.5 text-[11px] font-bold text-navy">{year}</span>
            </div>
            {error || balances.length === 0 ? (
              <p className="py-2 text-sm text-graphite/65">HR hasn&apos;t set up your leave balance for {year} yet.</p>
            ) : (
              <ul className="flex flex-col gap-3">
                {balances.map((b, i) => {
                  const entitled = Math.max(Number(b.entitled), 0);
                  const remaining = Math.max(Number(b.remaining), 0);
                  const pct = entitled > 0 ? Math.min(100, Math.round((remaining / entitled) * 100)) : 0;
                  return (
                    <li key={b.type!.name} className="rounded-2xl bg-arctic/80 p-3.5 ring-1 ring-lavender/80">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-sm font-semibold capitalize text-navy">{b.type!.name}</span>
                        <span className="font-heading text-base font-bold text-navy tabular-nums">
                          {formatDays(remaining)} <span className="text-xs font-normal text-graphite/55">/ {entitled}</span>
                        </span>
                      </div>
                      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-lavender">
                        <div className={`h-full rounded-full ${BARS[i % BARS.length]}`} style={{ width: `${pct}%` }} />
                      </div>
                      <p className="mt-1.5 text-[11px] text-graphite/55">{Number(b.used)} used this year</p>
                      {b.type!.accrual_worked_days !== null && b.type!.accrual_days !== null && (
                        <p className="mt-1 text-[11px] text-graphite/65">
                          Earned: {describeAccrual(Number(b.type!.accrual_days), b.type!.accrual_worked_days)}, up to {Number(b.type!.yearly_quota)} a
                          year. You&apos;ve worked {worked} {worked === 1 ? "day" : "days"} this year
                          {entitled < Number(b.type!.yearly_quota)
                            ? `; ${b.type!.accrual_worked_days - (worked % b.type!.accrual_worked_days)} more to earn the next.`
                            : "."}
                        </p>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          <UpcomingHolidays holidays={holidays} today={today} />

          <Card>
            <h2 className="mb-2 text-base font-bold">My leave requests</h2>
            {requests.length === 0 ? (
              <EmptyState icon={CalendarDays} title="No leave requests" subtitle="Your submitted leave requests will appear here." />
            ) : (
              <RequestList requests={requests} />
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}

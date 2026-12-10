import Link from "next/link";
import { CalendarClock, ChevronRight, ClipboardCheck, Settings, Users } from "lucide-react";
import { CheckInCard } from "@/components/check-in-card";
import { LeaveBalanceStrip } from "@/components/dashboard/leave-balance-strip";
import { MonthCalendar } from "@/components/dashboard/month-calendar";
import { HomeHero } from "@/components/home-hero";
import { Card } from "@/components/ui";
import { getMyAttendance, hasWfhToday } from "@/lib/attendance-server";
import { monthBounds } from "@/lib/calendar";
import { getLeaveSummary, getMonthCalendarDetails } from "@/lib/dashboard-server";
import { getFeatureFlags, isVisible } from "@/lib/features";
import { istDate } from "@/lib/format";
import { unreadCount } from "@/lib/notifications-server";
import { getMyRequests } from "@/lib/requests-server";
import { can } from "@/lib/roles";
import { requireEmployee } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";

export default async function HomePage() {
  const [me, flags] = await Promise.all([requireEmployee(), getFeatureFlags()]);
  const showAttendance = isVisible(flags, "attendance", me.role);
  const regulariseOn = isVisible(flags, "regularisation", me.role);
  const showLeave = isVisible(flags, "leave", me.role);
  const showWfh = isVisible(flags, "wfh", me.role);
  const showExpenses = isVisible(flags, "expenses", me.role);
  const requestsOn = showLeave || showWfh;

  const today = istDate();
  const month = monthBounds(today);

  const [attendance, pending, wfhToday, unread, myLeave, calendarDays] = await Promise.all([
    showAttendance ? getMyAttendance(me.id, 0) : Promise.resolve({ today: [] }),
    requestsOn || showExpenses ? pendingApprovals() : Promise.resolve(0),
    showWfh ? hasWfhToday(me.id) : Promise.resolve(false),
    unreadCount(),
    showLeave ? getMyRequests(me.id, "leave") : Promise.resolve([]),
    getMonthCalendarDetails(me.id, month.from, month.to, {
      attendance: showAttendance,
      leave: showLeave,
      wfh: showWfh,
      expenses: showExpenses,
    }),
  ]);

  const balances = showLeave ? await getLeaveSummary(me.id, month.year, myLeave) : [];
  const upcoming = myLeave
    .filter((r) => (r.status === "approved" || r.status === "pending") && r.end_date >= today)
    .sort((a, b) => a.start_date.localeCompare(b.start_date))
    .slice(0, 3)
    .map((r) => ({
      id: r.id,
      start: r.start_date,
      end: r.end_date,
      half: r.half,
      label: `${r.leave_type?.name ?? "Leave"} leave`,
      pending: r.status === "pending",
    }));

  const hasShortcuts = pending > 0 || can(me.role, "viewTeam") || can(me.role, "manageEmployees");

  return (
    <div className="flex flex-col gap-4 lg:gap-6 animate-fade-up">
      <HomeHero
        name={me.full_name}
        designation={me.designation}
        photoUrl={me.photo_url}
        unread={unread}
        roomForCard={showAttendance}
        extras={{
          team: can(me.role, "viewTeam"),
          approvals: requestsOn && can(me.role, "approveRequests"),
          admin: can(me.role, "manageEmployees"),
          badges: isVisible(flags, "badges", me.role),
        }}
      />

      <div className="flex flex-col gap-4 lg:grid lg:grid-cols-12 lg:items-start lg:gap-6">
        <div className="flex flex-col gap-4 lg:col-span-7">
          {showAttendance && (
            <div className="relative z-[1] -mt-24 flex flex-col gap-3 lg:mt-0">
              <CheckInCard sessions={attendance.today} consentAt={me.location_consent_at} wfhToday={wfhToday} />
              {regulariseOn && (
                <Link
                  href="/attendance#fix"
                  className="flex items-center justify-between gap-3 rounded-2xl border border-lavender bg-white px-4 py-3 shadow-[0_1px_3px_rgba(5,5,69,0.04)] transition hover:border-periwinkle hover:bg-lavender/20"
                >
                  <span className="flex items-center gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber/15 text-navy">
                      <CalendarClock className="h-4.5 w-4.5" />
                    </span>
                    <span>
                      <span className="block text-sm font-bold text-navy">Attendance regularisation</span>
                      <span className="block text-xs text-graphite/60">Missed a punch or arrived late? Fix a day</span>
                    </span>
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-navy px-3 py-1 text-xs font-semibold text-white">
                    Open
                    <ChevronRight className="h-3.5 w-3.5" />
                  </span>
                </Link>
              )}
            </div>
          )}

          {showLeave && (
            <div className="lg:hidden">
              <LeaveBalanceStrip balances={balances} />
            </div>
          )}

          {hasShortcuts && (
            <div className="flex flex-col gap-3">
              {pending > 0 && (
                <ShortcutCard
                  href="/approvals"
                  icon={ClipboardCheck}
                  title={`Pending approvals (${pending})`}
                  text="Leave, WFH, and expense claims waiting for you"
                  highlight
                />
              )}
              {can(me.role, "viewTeam") && (
                <ShortcutCard href="/team" icon={Users} title="My team" text="Who's in today, attendance log, and leave calendar" />
              )}
              {can(me.role, "manageEmployees") && (
                <ShortcutCard href="/admin" icon={Settings} title="Admin console" text="Employees, offices, leave setup, and flags" />
              )}
            </div>
          )}
        </div>

        <div className="flex flex-col gap-4 lg:col-span-5">
          {showLeave && (
            <div className="hidden lg:block">
              <LeaveBalanceStrip balances={balances} />
            </div>
          )}
          <MonthCalendar year={month.year} month={month.month} today={today} days={calendarDays} upcoming={upcoming} />
        </div>
      </div>
    </div>
  );
}

function ShortcutCard({
  href,
  icon: Icon,
  title,
  text,
  highlight = false,
}: {
  href: string;
  icon: typeof Users;
  title: string;
  text: string;
  highlight?: boolean;
}) {
  return (
    <Link href={href} className="group block">
      <Card interactive className={`flex items-center gap-3.5 py-4 ${highlight ? "bg-amber/15 ring-amber/45" : ""}`}>
        <span className={`flex size-10 shrink-0 items-center justify-center rounded-2xl ${highlight ? "bg-amber/30 text-navy" : "bg-lavender/75 text-navy"}`}>
          <Icon className="size-5" strokeWidth={2} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-heading text-sm font-bold text-navy">{title}</span>
          <span className="block truncate text-xs text-graphite/65">{text}</span>
        </span>
        <ChevronRight className="size-4 shrink-0 text-navy/50 transition-transform group-hover:translate-x-0.5 group-hover:text-navy" strokeWidth={2} />
      </Card>
    </Link>
  );
}

async function pendingApprovals(): Promise<number> {
  const supabase = await createClient();
  const [{ data }, { data: claims }] = await Promise.all([supabase.rpc("pending_approval_count"), supabase.rpc("expense_inbox")]);
  return (typeof data === "number" ? data : 0) + (Array.isArray(claims) ? claims.length : 0);
}

import Link from "next/link";
import { ChevronRight, Settings, Users } from "lucide-react";
import { CheckInCard } from "@/components/check-in-card";
import { LeaveBalanceStrip } from "@/components/dashboard/leave-balance-strip";
import { MonthCalendar } from "@/components/dashboard/month-calendar";
import { PendingBanner } from "@/components/dashboard/pending-banner";
import { TeamToday, type TeamTodayPerson } from "@/components/dashboard/team-today";
import { HomeHero } from "@/components/home-hero";
import { Card } from "@/components/ui";
import { getMyAttendance, hasWfhToday } from "@/lib/attendance-server";
import { monthBounds } from "@/lib/calendar";
import { getLeaveSummary, getMonthCalendarDetails, getPendingSummary } from "@/lib/dashboard-server";
import { getFeatureFlags, isVisible } from "@/lib/features";
import { istDate } from "@/lib/format";
import { unreadCount } from "@/lib/notifications-server";
import { bannerItems, type BannerAudience } from "@/lib/pending";
import { teamTodayScope } from "@/lib/presence";
import { getPresence } from "@/lib/presence-server";
import { getMyRequests } from "@/lib/requests-server";
import { can } from "@/lib/roles";
import { requireEmployee } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";

export default async function HomePage() {
  const [me, flags] = await Promise.all([requireEmployee(), getFeatureFlags()]);
  const showAttendance = isVisible(flags, "attendance", me.role);
  const showLeave = isVisible(flags, "leave", me.role);
  const showWfh = isVisible(flags, "wfh", me.role);
  const showExpenses = isVisible(flags, "expenses", me.role);
  const requestsOn = showLeave || showWfh;
  const approves = can(me.role, "approveRequests") || me.is_founder;
  const audience: BannerAudience =
    me.role === "super_admin" ? "account" : me.role === "admin" || me.role === "hr_exec" ? "hr" : approves ? "manager" : "employee";

  const today = istDate();
  const month = monthBounds(today);

  const [attendance, pending, wfhToday, unread, myLeave, calendarDays, presence, team] = await Promise.all([
    showAttendance ? getMyAttendance(me.id, 0) : Promise.resolve({ today: [] }),
    getPendingSummary(me.id, {
      approves,
      paysClaims: can(me.role, "manageEmployees"),
      makesRequests: me.role !== "super_admin",
      // Regularisations ride on attendance, so the request inbox is read whenever any request module is on.
      requests: requestsOn || showAttendance,
      expenses: showExpenses,
    }),
    showWfh ? hasWfhToday(me.id) : Promise.resolve(false),
    unreadCount(),
    showLeave ? getMyRequests(me.id, "leave") : Promise.resolve([]),
    getMonthCalendarDetails(me.id, month.from, month.to, {
      attendance: showAttendance,
      leave: showLeave,
      wfh: showWfh,
      expenses: showExpenses,
    }),
    getPresence(),
    teamPeople(),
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

  const banner = bannerItems(pending.waiting, pending.toPay, pending.mine);
  const teamScope = teamTodayScope(me, team);
  const teamToday = team.filter((p) => teamScope.has(p.id));
  const wholeCompany = me.role === "admin" || me.role === "hr_exec" || me.role === "super_admin";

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
          approvals: (requestsOn && can(me.role, "approveRequests")) || me.is_founder,
          admin: can(me.role, "manageEmployees"),
          badges: isVisible(flags, "badges", me.role),
        }}
      />

      <div className="flex flex-col gap-4 lg:grid lg:grid-cols-12 lg:items-start lg:gap-6">
        <div className="flex flex-col gap-4 lg:col-span-7">
          {showAttendance && (
            <div className="relative z-[1] -mt-24 lg:mt-0">
              <CheckInCard sessions={attendance.today} consentAt={me.location_consent_at} wfhToday={wfhToday} />
            </div>
          )}

          <PendingBanner
            audience={audience}
            waiting={pending.waiting || pending.toPay ? banner.waiting : null}
            mine={pending.mine ? banner.mine : null}
          />

          {showLeave && (
            <div className="lg:hidden">
              <LeaveBalanceStrip balances={balances} />
            </div>
          )}

          {can(me.role, "manageEmployees") && (
            <ShortcutCard href="/admin" icon={Settings} title="Admin console" text="Employees, offices, leave setup, and flags" />
          )}
        </div>

        <div className="flex flex-col gap-4 lg:col-span-5">
          {showLeave && (
            <div className="hidden lg:block">
              <LeaveBalanceStrip balances={balances} />
            </div>
          )}
          <TeamToday
            title={wholeCompany ? "Company today" : "Team today"}
            people={teamToday}
            presence={presence}
            moreHref={can(me.role, "viewTeam") ? "/attendance?team=today#team" : "/people"}
          />
          <MonthCalendar year={month.year} month={month.month} today={today} days={calendarDays} upcoming={upcoming} presence={presence} />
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

/** Everyone in the directory (no super-admin account), for the Team today card's scope. */
async function teamPeople(): Promise<(TeamTodayPerson & { manager_id: string | null })[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("employees")
    .select("id,full_name,photo_url,manager_id")
    .eq("active", true)
    .neq("role", "super_admin")
    .order("full_name");
  return data ?? [];
}

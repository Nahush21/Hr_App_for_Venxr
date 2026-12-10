import Link from "next/link";
import { CalendarDays, ChevronRight, ClipboardCheck, FileText, Laptop, Network, Settings, Users } from "lucide-react";
import { CheckInCard } from "@/components/check-in-card";
import { LeaveBalanceStrip } from "@/components/dashboard/leave-balance-strip";
import { MonthCalendar } from "@/components/dashboard/month-calendar";
import { HomeHero } from "@/components/home-hero";
import { Card } from "@/components/ui";
import { getMyAttendance, hasWfhToday } from "@/lib/attendance-server";
import { monthBounds } from "@/lib/calendar";
import { getLeaveSummary, getMyLeaveDays } from "@/lib/dashboard-server";
import { getFeatureFlags, isVisible, type Feature } from "@/lib/features";
import { istDate } from "@/lib/format";
import { unreadCount } from "@/lib/notifications-server";
import { getMyRequests } from "@/lib/requests-server";
import { can } from "@/lib/roles";
import { requireEmployee } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";

const QUICK_ACTIONS: { href: string; label: string; icon: typeof Users; feature?: Feature }[] = [
  { href: "/leave", label: "Apply leave", icon: CalendarDays, feature: "leave" },
  { href: "/wfh", label: "Request WFH", icon: Laptop, feature: "wfh" },
  { href: "/org", label: "Org chart", icon: Network },
  { href: "/documents", label: "Documents", icon: FileText },
];

export default async function HomePage() {
  const [me, flags] = await Promise.all([requireEmployee(), getFeatureFlags()]);
  const requestsOn = isVisible(flags, "leave", me.role) || isVisible(flags, "wfh", me.role);
  const [attendance, pending] = await Promise.all([
    isVisible(flags, "attendance", me.role) ? getMyAttendance(me.id, 0) : Promise.resolve({ today: [] }),
    requestsOn || isVisible(flags, "expenses", me.role) ? pendingApprovals() : Promise.resolve(0),
  ]);
  const showLeave = isVisible(flags, "leave", me.role);
  const today = istDate();
  const month = monthBounds(today);
  const [wfhToday, unread, myLeave, leaveDays] = await Promise.all([
    isVisible(flags, "wfh", me.role) ? hasWfhToday(me.id) : Promise.resolve(false),
    unreadCount(),
    showLeave ? getMyRequests(me.id, "leave") : Promise.resolve([]),
    showLeave ? getMyLeaveDays(me.id, month.from, month.to) : Promise.resolve(new Map()),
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
  const actions = QUICK_ACTIONS.filter((a) => !a.feature || isVisible(flags, a.feature, me.role));
  const showCheckIn = isVisible(flags, "attendance", me.role);
  const hasShortcuts = pending > 0 || can(me.role, "viewTeam") || can(me.role, "manageEmployees");

  return (
    <div className="flex flex-col gap-4 lg:gap-6 animate-fade-up">
      <HomeHero
        name={me.full_name}
        designation={me.designation}
        photoUrl={me.photo_url}
        unread={unread}
        roomForCard={showCheckIn}
        extras={{
          team: can(me.role, "viewTeam"),
          approvals: requestsOn && can(me.role, "approveRequests"),
          admin: can(me.role, "manageEmployees"),
          badges: isVisible(flags, "badges", me.role),
        }}
      />

      <div className="flex flex-col gap-4 lg:grid lg:grid-cols-12 lg:items-start lg:gap-6">
        <div className="flex flex-col gap-4 lg:col-span-7">
          {showCheckIn && (
            <div className="relative z-[1] -mt-24 lg:mt-0">
              <CheckInCard sessions={attendance.today} consentAt={me.location_consent_at} wfhToday={wfhToday} />
            </div>
          )}

          {showLeave && (
            <div className="lg:hidden">
              <LeaveBalanceStrip balances={balances} />
            </div>
          )}

          <div className="grid grid-cols-4 gap-2.5">
            {actions.map(({ href, label, icon: Icon }) => (
              <Link
                key={label}
                href={href}
                className="group flex flex-col items-center gap-2 rounded-3xl bg-white p-3 text-center shadow-venxr ring-1 ring-lavender/90 transition-all hover:-translate-y-0.5 hover:ring-periwinkle"
              >
                <span className="flex size-11 items-center justify-center rounded-2xl bg-lavender/75 text-navy transition-colors group-hover:bg-navy group-hover:text-white">
                  <Icon className="size-5" strokeWidth={1.9} />
                </span>
                <span className="text-[11px] font-semibold leading-tight text-graphite">{label}</span>
              </Link>
            ))}
          </div>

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

        {showLeave && (
          <div className="flex flex-col gap-4 lg:col-span-5">
            <div className="hidden lg:block">
              <LeaveBalanceStrip balances={balances} />
            </div>
            <MonthCalendar year={month.year} month={month.month} today={today} leave={leaveDays} upcoming={upcoming} />
          </div>
        )}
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

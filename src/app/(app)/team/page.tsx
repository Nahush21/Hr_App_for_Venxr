import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronLeft, ChevronRight, ClipboardCheck, Download } from "lucide-react";
import { PeopleList } from "@/components/profile/profile-view";
import { Avatar, Card, Chip, ComingSoon, PageHeader } from "@/components/ui";
import { formatHm } from "@/lib/attendance";
import { getFeatureFlags, isVisible } from "@/lib/features";
import { formatDate, formatTime, istDate } from "@/lib/format";
import { monthName } from "@/lib/requests";
import { can } from "@/lib/roles";
import { requireEmployee } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { countByStatus, isIsoDate, shiftMonth, STATUS_ORDER, TEAM_STATUS, type TeamRow } from "@/lib/team";

type View = "today" | "attendance" | "calendar";
type CalendarRow = { day: string; employee_id: string; full_name: string; kind: "leave" | "wfh"; portion: number; half: "first" | "second" | null };

const VIEWS: { key: View; label: string }[] = [
  { key: "today", label: "Today" },
  { key: "attendance", label: "Attendance" },
  { key: "calendar", label: "Leave calendar" },
];

const dayLabel = (d: string, opts: Intl.DateTimeFormatOptions = { weekday: "short", day: "numeric", month: "short" }) =>
  formatDate(`${d}T00:00:00+05:30`, opts);

export default async function TeamPage({ searchParams }: { searchParams: Promise<{ view?: string; date?: string; month?: string }> }) {
  const [me, flags, params] = await Promise.all([requireEmployee(), getFeatureFlags(), searchParams]);
  if (!can(me.role, "viewTeam")) redirect("/");
  const supabase = await createClient();

  // Until S7 is switched on, managers keep the simple list of direct reports.
  if (!isVisible(flags, "team", me.role)) {
    const { data: reports } = await supabase
      .from("employees")
      .select("id,full_name,photo_url,designation")
      .eq("manager_id", me.id)
      .eq("active", true)
      .order("full_name");
    return (
      <div className="flex flex-col gap-4">
        <PageHeader title="My team" subtitle="Your direct reports" />
        <Card>
          {reports && reports.length > 0 ? <PeopleList people={reports} /> : <p className="py-6 text-center text-sm text-graphite/70">No one reports to you directly yet.</p>}
        </Card>
        <ComingSoon icon={ClipboardCheck} title="Team attendance" slice="S7">
          See who is in today, attendance for any date with CSV export, and the team leave calendar.
        </ComingSoon>
      </div>
    );
  }

  const view: View = VIEWS.some((v) => v.key === params.view) ? (params.view as View) : "today";
  const today = istDate();
  const isHr = can(me.role, "manageEmployees");

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="My team" subtitle={isHr ? "Everyone at Venxr" : "Your reporting line"} />
      {!flags.team && <p className="-mt-2 text-xs text-graphite/60">Hidden from staff until switched on in Admin.</p>}
      <nav className="grid grid-cols-3 gap-1 rounded-full bg-white p-1 ring-1 ring-lavender">
        {VIEWS.map((v) => (
          <Link
            key={v.key}
            href={`/team?view=${v.key}`}
            aria-current={view === v.key ? "page" : undefined}
            className={`rounded-full py-2 text-center text-xs font-bold ${view === v.key ? "bg-navy text-white" : "text-navy"}`}
          >
            {v.label}
          </Link>
        ))}
      </nav>
      {view === "calendar" ? (
        <LeaveCalendar month={/^\d{4}-\d{2}$/.test(params.month ?? "") ? params.month! : today.slice(0, 7)} />
      ) : (
        <DayView date={view === "today" ? today : isIsoDate(params.date) ? params.date : today} showPicker={view === "attendance"} isToday={view === "today"} />
      )}
    </div>
  );
}

async function DayView({ date, showPicker, isToday }: { date: string; showPicker: boolean; isToday: boolean }) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("team_day", { p_date: date });
  const rows = (data ?? []) as TeamRow[];
  const counts = countByStatus(rows);

  return (
    <>
      {showPicker && (
        <Card>
          <form className="flex items-end gap-2">
            <input type="hidden" name="view" value="attendance" />
            <label className="flex flex-1 flex-col gap-1 text-sm font-medium text-navy">
              Date
              <input type="date" name="date" defaultValue={date} max={istDate()} className="h-12 rounded-2xl border border-periwinkle px-2 text-base text-graphite outline-none focus:border-navy" />
            </label>
            <button className="h-12 rounded-full bg-navy px-5 text-sm font-bold text-white">Show</button>
          </form>
          <a
            href={`/team/attendance.csv?date=${date}`}
            className="mt-3 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full border border-navy/30 bg-white px-6 text-sm font-bold text-navy"
          >
            <Download className="size-5" strokeWidth={2} /> Export CSV · {dayLabel(date)}
          </a>
        </Card>
      )}

      <div className="grid grid-cols-5 gap-1">
        {STATUS_ORDER.map((s) => (
          <div key={s} className="flex flex-col items-center rounded-2xl bg-white px-1 py-2 text-center ring-1 ring-lavender">
            <span className="font-heading text-xl font-bold text-navy">{counts[s]}</span>
            <span className="text-[10px] leading-tight text-graphite/70">{TEAM_STATUS[s].label}</span>
          </div>
        ))}
      </div>

      <Card>
        <h2 className="mb-1 font-bold">{isToday ? "Today" : dayLabel(date, { weekday: "long", day: "numeric", month: "long" })}</h2>
        {error ? (
          <p className="py-4 text-sm text-[#a3202a]">Couldn&apos;t load the team: {error.message}</p>
        ) : rows.length === 0 ? (
          <p className="py-6 text-center text-sm text-graphite/70">No one in your reporting line yet.</p>
        ) : (
          <ul className="divide-y divide-lavender">
            {rows.map((r) => (
              <li key={r.employee_id}>
                <Link href={`/people/${r.employee_id}`} className="flex items-center gap-3 py-3">
                  <Avatar name={r.full_name} src={r.photo_url} size={36} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-graphite">{r.full_name}</span>
                    <span className="block truncate text-xs text-graphite/70">
                      {r.first_in ? `${formatTime(r.first_in)} – ${r.checked_in ? "now" : formatTime(r.last_out)}` : (r.designation ?? r.department ?? "—")}
                      {r.leave_portion === 0.5 ? " · half-day leave" : ""}
                      {r.wfh_approved && r.status === "not_checked_in" ? " · WFH approved" : ""}
                    </span>
                  </span>
                  {r.minutes > 0 && <span className="text-sm font-medium tabular-nums text-navy">{formatHm(r.minutes)}</span>}
                  <Chip tone={TEAM_STATUS[r.status].tone}>{TEAM_STATUS[r.status].label}</Chip>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}

async function LeaveCalendar({ month }: { month: string }) {
  const supabase = await createClient();
  const { data } = await supabase.rpc("team_leave_calendar", { p_month: `${month}-01` });
  const rows = (data ?? []) as CalendarRow[];
  const byDay = new Map<string, CalendarRow[]>();
  for (const r of rows) byDay.set(r.day, [...(byDay.get(r.day) ?? []), r]);

  return (
    <Card>
      <div className="mb-2 flex items-center justify-between">
        <Link href={`/team?view=calendar&month=${shiftMonth(month, -1)}`} aria-label="Previous month" className="flex size-10 items-center justify-center rounded-full text-navy">
          <ChevronLeft className="size-5" strokeWidth={2} />
        </Link>
        <h2 className="font-bold">
          {monthName(month)} {month.slice(0, 4)}
        </h2>
        <Link href={`/team?view=calendar&month=${shiftMonth(month, 1)}`} aria-label="Next month" className="flex size-10 items-center justify-center rounded-full text-navy">
          <ChevronRight className="size-5" strokeWidth={2} />
        </Link>
      </div>
      {byDay.size === 0 ? (
        <p className="py-6 text-center text-sm text-graphite/70">No approved leave or WFH this month.</p>
      ) : (
        <ul className="divide-y divide-lavender">
          {[...byDay].map(([day, people]) => (
            <li key={day} className="py-3">
              <p className="text-sm font-bold text-navy">{dayLabel(day)}</p>
              <ul className="mt-1 flex flex-wrap gap-1">
                {people.map((p) => (
                  <li key={`${p.employee_id}-${p.kind}`}>
                    <Chip tone={p.kind === "leave" ? "warning" : "badge"}>
                      {p.full_name.split(" ")[0]} · {p.kind === "leave" ? "Leave" : "WFH"}
                      {p.half ? ` (${p.half} half)` : ""}
                    </Chip>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

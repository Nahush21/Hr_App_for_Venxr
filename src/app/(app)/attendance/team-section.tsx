import Link from "next/link";
import { CalendarDays, ChevronLeft, ChevronRight, Download, Users } from "lucide-react";
import { Avatar, Card, Chip, EmptyState } from "@/components/ui";
import { formatHm, REG_WINDOW_DAYS } from "@/lib/attendance";
import { formatDate, formatTime, istDate } from "@/lib/format";
import { monthName } from "@/lib/requests";
import { canRegulariseFor, type Role } from "@/lib/roles";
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

/**
 * Team section of the Attendance tab (was the separate My team page): who's in today,
 * attendance for any date with CSV and the Correct button, and the leave calendar.
 * Shown to managers, HR, HR execs and the super-admin; `team_day()` limits the rows.
 */
export async function TeamSection({
  params,
  isHr,
  corrector,
}: {
  params: { team?: string; date?: string; month?: string };
  isHr: boolean;
  /** The viewer when they regularise others (HR, HR exec, super-admin, founder). */
  corrector: { id: string; role: Role; is_founder: boolean } | null;
}) {
  const view: View = VIEWS.some((v) => v.key === params.team) ? (params.team as View) : "today";
  const today = istDate();

  return (
    <section id="team" className="flex scroll-mt-24 flex-col gap-5">
      <div>
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-navy/55">{isHr ? "Everyone at Venxr" : "Your reporting line"}</p>
        <h2 className="text-lg font-bold text-navy">Team attendance</h2>
      </div>

      <nav
        aria-label="Team views"
        className="grid max-w-md grid-cols-3 gap-1 rounded-full bg-white p-1.5 shadow-venxr ring-1 ring-lavender/90"
      >
        {VIEWS.map((v) => (
          <Link
            key={v.key}
            href={`/attendance?team=${v.key}#team`}
            aria-current={view === v.key ? "page" : undefined}
            className={`rounded-full py-2 text-center text-xs font-bold tracking-tight transition-all sm:text-sm ${
              view === v.key ? "bg-navy text-white shadow-sm" : "text-navy/70 hover:bg-arctic hover:text-navy"
            }`}
          >
            {v.label}
          </Link>
        ))}
      </nav>

      {view === "calendar" ? (
        <LeaveCalendar month={/^\d{4}-\d{2}$/.test(params.month ?? "") ? params.month! : today.slice(0, 7)} />
      ) : (
        <DayView
          date={view === "today" ? today : isIsoDate(params.date) ? params.date : today}
          showPicker={view === "attendance"}
          isToday={view === "today"}
          corrector={corrector}
        />
      )}
    </section>
  );
}

async function DayView({
  date,
  showPicker,
  isToday,
  corrector,
}: {
  date: string;
  showPicker: boolean;
  isToday: boolean;
  /** The viewer when they regularise others (HR, HR exec, super-admin, founder); Team → Attendance only. */
  corrector: { id: string; role: Role; is_founder: boolean } | null;
}) {
  const supabase = await createClient();
  const oldestFixable = istDate(new Date(Date.now() - REG_WINDOW_DAYS * 86400000));
  const correctable = showPicker && corrector !== null && date < istDate() && date >= oldestFixable;
  const { data, error } = await supabase.rpc("team_day", { p_date: date });
  const rows = (data ?? []) as TeamRow[];
  const counts = countByStatus(rows);
  // Who the viewer may correct depends on each person's role (canRegulariseFor).
  const roles = new Map<string, Role>();
  if (correctable && rows.length > 0) {
    const { data: people } = await supabase
      .from("employees")
      .select("id,role")
      .in("id", rows.map((r) => r.employee_id))
      .returns<{ id: string; role: Role }[]>();
    for (const p of people ?? []) roles.set(p.id, p.role);
  }

  return (
    <>
      {showPicker && (
        <Card className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <form action="/attendance#team" className="flex flex-1 items-end gap-2.5">
            <input type="hidden" name="team" value="attendance" />
            <label className="flex flex-1 flex-col gap-1.5 text-xs font-semibold uppercase tracking-wider text-navy/70">
              Date
              <input
                type="date"
                name="date"
                defaultValue={date}
                max={istDate()}
                className="h-11 rounded-2xl border border-periwinkle/80 bg-arctic/70 px-3 text-sm text-graphite outline-none focus:border-navy focus:bg-white"
              />
            </label>
            <button className="h-11 rounded-full bg-navy px-5 text-sm font-bold text-white transition-colors hover:bg-navy/90">Show</button>
          </form>
          <a
            href={`/attendance/team.csv?date=${date}`}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-white px-5 text-sm font-bold text-navy ring-1 ring-periwinkle transition-colors hover:bg-arctic"
          >
            <Download className="size-4" strokeWidth={2} /> Export CSV · {dayLabel(date)}
          </a>
        </Card>
      )}

      <div className="grid grid-cols-5 gap-2">
        {STATUS_ORDER.map((s) => (
          <div key={s} className="flex flex-col items-center rounded-2xl bg-white px-2 py-3 text-center shadow-venxr ring-1 ring-lavender/90">
            <span className="font-heading text-2xl font-bold text-navy tabular-nums">{counts[s]}</span>
            <span className="mt-1 text-[10px] font-medium leading-tight text-graphite/65 sm:text-[11px]">{TEAM_STATUS[s].label}</span>
          </div>
        ))}
      </div>

      <Card>
        <h2 className="mb-2 text-base font-bold">{isToday ? "Today" : dayLabel(date, { weekday: "long", day: "numeric", month: "long" })}</h2>
        {error ? (
          <p className="py-4 text-sm text-[#a3202a]">Couldn&apos;t load the team: {error.message}</p>
        ) : rows.length === 0 ? (
          <EmptyState icon={Users} title="No team members yet" subtitle="Employees in your reporting line will show up here." />
        ) : (
          <ul className="divide-y divide-lavender/75">
            {rows.map((r) => (
              <li key={r.employee_id} className="flex items-center gap-2">
                <Link
                  href={`/people/${r.employee_id}`}
                  className="-mx-2 flex min-w-0 flex-1 items-center gap-3 rounded-2xl px-2 py-3 transition-colors hover:bg-arctic"
                >
                  <Avatar name={r.full_name} src={r.photo_url} size={38} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-navy">{r.full_name}</span>
                    <span className="mt-0.5 block truncate text-xs text-graphite/65">
                      {r.first_in ? `${formatTime(r.first_in)} – ${r.checked_in ? "now" : formatTime(r.last_out)}` : (r.designation ?? r.department ?? "—")}
                      {r.leave_portion === 0.5 ? " · half-day leave" : ""}
                      {r.wfh_approved && r.status === "not_checked_in" ? " · WFH approved" : ""}
                    </span>
                  </span>
                  {r.minutes > 0 && <span className="font-heading text-sm font-bold tabular-nums text-navy">{formatHm(r.minutes)}</span>}
                  <Chip tone={TEAM_STATUS[r.status].tone} dot>
                    {TEAM_STATUS[r.status].label}
                  </Chip>
                </Link>
                {correctable &&
                  r.status !== "on_leave" &&
                  roles.has(r.employee_id) &&
                  canRegulariseFor(corrector!, { id: r.employee_id, role: roles.get(r.employee_id)! }) && (
                  <Link
                    href={`/attendance/correct?employee=${r.employee_id}&date=${date}`}
                    className="shrink-0 rounded-full bg-lavender/80 px-3 py-1 text-xs font-bold text-navy transition-colors hover:bg-navy hover:text-white"
                  >
                    Correct
                  </Link>
                )}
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
      <div className="mb-3 flex items-center justify-between">
        <Link
          href={`/attendance?team=calendar&month=${shiftMonth(month, -1)}#team`}
          aria-label="Previous month"
          className="flex size-10 items-center justify-center rounded-full text-navy transition-colors hover:bg-arctic"
        >
          <ChevronLeft className="size-5" strokeWidth={2} />
        </Link>
        <h2 className="text-base font-bold">
          {monthName(month)} {month.slice(0, 4)}
        </h2>
        <Link
          href={`/attendance?team=calendar&month=${shiftMonth(month, 1)}#team`}
          aria-label="Next month"
          className="flex size-10 items-center justify-center rounded-full text-navy transition-colors hover:bg-arctic"
        >
          <ChevronRight className="size-5" strokeWidth={2} />
        </Link>
      </div>
      {byDay.size === 0 ? (
        <EmptyState icon={CalendarDays} title="Full house this month" subtitle="No approved leave or WFH scheduled." />
      ) : (
        <ul className="divide-y divide-lavender/75">
          {[...byDay].map(([day, people]) => (
            <li key={day} className="py-3.5">
              <p className="text-xs font-bold uppercase tracking-wider text-navy/70">{dayLabel(day)}</p>
              <ul className="mt-2 flex flex-wrap gap-1.5">
                {people.map((p) => (
                  <li key={`${p.employee_id}-${p.kind}`}>
                    <Chip tone={p.kind === "leave" ? "warning" : "badge"} dot>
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

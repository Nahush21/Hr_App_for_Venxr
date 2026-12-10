import Link from "next/link";
import { monthGrid, monthTitle } from "@/lib/calendar";
import type { LeaveDay } from "@/lib/dashboard-server";
import { describeDates, type Half } from "@/lib/requests";

export type UpcomingLeave = { id: string; start: string; end: string; half: Half; label: string; pending: boolean };

const WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];

/** Clean month-at-a-glance calendar matching the Venxr dashboard design. */
export function MonthCalendar({
  year,
  month,
  today,
  leave,
  upcoming,
}: {
  year: number;
  month: number;
  today: string;
  leave: Map<string, LeaveDay>;
  upcoming: UpcomingLeave[];
}) {
  return (
    <section className="rounded-[1.75rem] bg-white p-5 shadow-venxr ring-1 ring-lavender/90">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-bold tracking-tight">{monthTitle(year, month)}</h2>
        <div className="flex items-center gap-3.5 text-xs font-medium text-graphite/70">
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-periwinkle" aria-hidden /> Leave
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-amber" aria-hidden /> Pending
          </span>
        </div>
      </div>

      <table className="mt-4 w-full table-fixed text-center text-sm">
        <thead>
          <tr>
            {WEEKDAYS.map((d, i) => (
              <th key={i} scope="col" className="pb-2 text-xs font-medium text-graphite/55">
                {d}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {monthGrid(year, month).map((week, w) => (
            <tr key={w}>
              {week.map((day, i) => (
                <td key={i} className="py-1">
                  {day && <DayCell day={day} isToday={day === today} weekend={i >= 5} leave={leave.get(day)} />}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>

      {upcoming.length > 0 && (
        <ul className="mt-4 flex flex-col gap-2 border-t border-lavender/80 pt-3.5 text-xs">
          {upcoming.map((u) => (
            <li key={u.id}>
              <Link href={`/requests/${u.id}`} className="flex items-center gap-2.5 rounded-xl px-1 py-1 transition-colors hover:bg-arctic">
                <span className={`size-2.5 shrink-0 rounded-full ${u.pending ? "bg-amber" : "bg-periwinkle"}`} aria-hidden />
                <span className="font-bold text-navy">{describeDates(u.start, u.end, u.half)}</span>
                <span className="truncate text-graphite/70">
                  {u.label}
                  {u.pending && " · pending"}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function DayCell({ day, isToday, weekend, leave }: { day: string; isToday: boolean; weekend: boolean; leave?: LeaveDay }) {
  const n = Number(day.slice(8));
  const style = isToday
    ? "bg-navy font-bold text-white"
    : leave?.status === "approved"
      ? "bg-lavender font-bold text-navy"
      : leave?.status === "pending"
        ? "bg-amber/25 font-bold text-navy"
        : weekend
          ? "text-graphite/40"
          : "font-medium text-graphite";
  const label = [isToday && "today", leave && `${leave.status} leave${leave.half ? ` (${leave.half} half)` : ""}`].filter(Boolean).join(", ");
  return (
    <span
      className={`mx-auto flex size-8 items-center justify-center rounded-full tabular-nums ${style}`}
      aria-label={label ? `${n}, ${label}` : undefined}
      aria-current={isToday ? "date" : undefined}
    >
      {n}
    </span>
  );
}

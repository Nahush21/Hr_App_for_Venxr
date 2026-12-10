import Link from "next/link";
import { CheckInCard } from "@/components/check-in-card";
import { SessionDuration } from "@/components/session-duration";
import { Card, Chip, PageHeader } from "@/components/ui";
import { formatHm, type Session } from "@/lib/attendance";
import { RequestList } from "@/components/request-list";
import { getMyAttendance, hasWfhToday } from "@/lib/attendance-server";
import { isVisible } from "@/lib/features";
import { formatDate, formatTime, istDate } from "@/lib/format";
import { requireFeature } from "@/lib/guards";
import { getMyRequests } from "@/lib/requests-server";
import { RegulariseForm, type FixableDay } from "./regularise-form";

const STATUS: Record<Session["status"], { label: string; tone: "success" | "danger" | "warning" | "neutral" }> = {
  open: { label: "In progress", tone: "success" },
  closed: { label: "Done", tone: "neutral" },
  missed_punch: { label: "Missed punch", tone: "danger" },
  regularised: { label: "Regularised", tone: "warning" },
};

export default async function AttendancePage({ searchParams }: { searchParams: Promise<{ fix?: string }> }) {
  const { me, flags } = await requireFeature("attendance");
  const regulariseOn = isVisible(flags, "regularisation", me.role);
  const [{ today, history }, wfhToday, { fix }, fixes] = await Promise.all([
    getMyAttendance(me.id),
    isVisible(flags, "wfh", me.role) ? hasWfhToday(me.id) : Promise.resolve(false),
    searchParams,
    regulariseOn ? getMyRequests(me.id, "regularisation", 10) : Promise.resolve([]),
  ]);

  const byDay = new Map<string, Session[]>();
  for (const s of history) byDay.set(s.work_date, [...(byDay.get(s.work_date) ?? []), s]);

  // The last 7 days (not today) can be regularised; label each with what happened.
  const fixable: FixableDay[] = Array.from({ length: 7 }, (_, i) => istDate(new Date(Date.now() - (i + 1) * 86400000))).map((date) => {
    const sessions = byDay.get(date) ?? [];
    const note = sessions.some((s) => s.status === "missed_punch")
      ? "missed punch"
      : sessions.length === 0
        ? "no check-in"
        : `${formatHm(sessions.reduce((t, s) => t + s.minutes, 0))} recorded`;
    return { date, label: `${formatDate(`${date}T00:00:00+05:30`, { weekday: "short", day: "numeric", month: "short" })} · ${note}` };
  });

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Attendance" subtitle="Check in at the office; check out from anywhere." />
      <CheckInCard sessions={today} consentAt={me.location_consent_at} hiddenNote={!flags.attendance} wfhToday={wfhToday} />

      {today.length > 0 && (
        <Card>
          <h2 className="mb-1 font-bold">Today&apos;s sessions</h2>
          <SessionList sessions={today} />
        </Card>
      )}

      <Card>
        <h2 className="mb-1 font-bold">Last 14 days</h2>
        {byDay.size === 0 ? (
          <p className="py-4 text-sm text-graphite/70">No attendance yet.</p>
        ) : (
          <ul className="divide-y divide-lavender">
            {[...byDay].map(([day, sessions]) => {
              const minutes = sessions.reduce((t, s) => t + (s.status === "missed_punch" ? 0 : s.minutes), 0);
              const missed = sessions.some((s) => s.status === "missed_punch");
              return (
                <li key={day} className="flex items-center justify-between gap-3 py-3 text-sm">
                  <span>{formatDate(`${day}T00:00:00+05:30`, { weekday: "short", day: "numeric", month: "short" })}</span>
                  <span className="flex items-center gap-2">
                    {missed && regulariseOn && fixable.some((f) => f.date === day) && (
                      <Link href={`/attendance?fix=${day}#fix`} className="text-xs font-bold text-navy underline">
                        Regularise
                      </Link>
                    )}
                    {missed && <Chip tone="danger">Missed punch</Chip>}
                    <span className="font-medium tabular-nums">{formatHm(minutes)}</span>
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      {regulariseOn && (
        <Card>
          <h2 className="font-bold">Fix a day</h2>
          <p className="mb-3 text-sm text-graphite/70">Forgot to check in or out, or checked in late? Ask your manager to correct the last 7 days.</p>
          <RegulariseForm days={fixable} initialDate={fix} />
          {fixes.length > 0 && (
            <>
              <h3 className="mt-5 font-heading text-sm font-bold text-navy">My fix requests</h3>
              <RequestList requests={fixes} />
            </>
          )}
        </Card>
      )}
    </div>
  );
}

function SessionList({ sessions }: { sessions: Session[] }) {
  return (
    <ul className="divide-y divide-lavender">
      {[...sessions].reverse().map((s) => (
        <li key={s.id} className="flex items-center justify-between gap-3 py-3 text-sm">
          <span>
            {formatTime(s.check_in_at)} – {s.status === "open" ? "now" : formatTime(s.check_out_at)}
            <span className="block text-xs text-graphite/70">{s.mode === "wfh" ? "Work from home" : s.office_name ?? "Office"}</span>
          </span>
          <span className="flex items-center gap-2">
            <Chip tone={s.auto_checked_out ? "warning" : STATUS[s.status].tone}>{s.auto_checked_out ? "Auto checked out" : STATUS[s.status].label}</Chip>
            <SessionDuration session={s} />
          </span>
        </li>
      ))}
    </ul>
  );
}

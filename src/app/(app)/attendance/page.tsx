import { CheckInCard } from "@/components/check-in-card";
import { Card, Chip, PageHeader } from "@/components/ui";
import { formatHm, type Session } from "@/lib/attendance";
import { getMyAttendance } from "@/lib/attendance-server";
import { formatDate, formatTime } from "@/lib/format";
import { requireFeature } from "@/lib/guards";

const STATUS: Record<Session["status"], { label: string; tone: "success" | "danger" | "warning" | "neutral" }> = {
  open: { label: "In progress", tone: "success" },
  closed: { label: "Done", tone: "neutral" },
  missed_punch: { label: "Missed punch", tone: "danger" },
  regularised: { label: "Regularised", tone: "warning" },
};

export default async function AttendancePage() {
  const { me, flags } = await requireFeature("attendance");
  const { today, history } = await getMyAttendance(me.id);

  const byDay = new Map<string, Session[]>();
  for (const s of history) byDay.set(s.work_date, [...(byDay.get(s.work_date) ?? []), s]);

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Attendance" subtitle="Check in at the office; check out from anywhere." />
      <CheckInCard sessions={today} consentAt={me.location_consent_at} hiddenNote={!flags.attendance} />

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
                    {missed && <Chip tone="danger">Missed punch</Chip>}
                    <span className="font-medium tabular-nums">{formatHm(minutes)}</span>
                  </span>
                </li>
              );
            })}
          </ul>
        )}
        <p className="mt-2 text-xs text-graphite/70">Missed a check-out? Regularisation to fix the day arrives in S6.</p>
      </Card>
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
            <Chip tone={STATUS[s.status].tone}>{STATUS[s.status].label}</Chip>
            {s.status !== "open" && <span className="font-medium tabular-nums">{formatHm(s.minutes)}</span>}
          </span>
        </li>
      ))}
    </ul>
  );
}

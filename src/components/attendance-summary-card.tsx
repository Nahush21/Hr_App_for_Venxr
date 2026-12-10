"use client";

import { Clock, LogOut, MapPin } from "lucide-react";
import { formatDuration, summarizeAttendance, type Session } from "@/lib/attendance";
import { LocationConsentSheet } from "./location-consent";
import { useCheckInAction } from "./use-check-in";

/**
 * Option 1: Attendance page top card focuses on weekly hours & monthly metrics
 * (Present, WFH, On-time %, Missed) plus a compact one-tap Check In / Out pill,
 * keeping Home's circular CheckInCard completely distinct.
 */
export function AttendanceSummaryCard({
  todaySessions,
  allSessions,
  todayYmd,
  consentAt,
  wfhToday = false,
}: {
  todaySessions: Session[];
  allSessions: Session[];
  todayYmd: string;
  consentAt: string | null;
  wfhToday?: boolean;
}) {
  const { now, open, busy, feedback, askConsent, setAskConsent, setConsent, status, run } = useCheckInAction(
    todaySessions,
    consentAt,
    wfhToday,
  );

  const summary = summarizeAttendance(allSessions, todayYmd, now);
  const weekPct = Math.min(Math.round((summary.weekMinutes / summary.weekTargetMinutes) * 100), 100);
  const monthLabel = new Intl.DateTimeFormat("en-US", { month: "long", timeZone: "Asia/Kolkata" }).format(
    new Date(`${todayYmd}T00:00:00+05:30`),
  );

  return (
    <section className="relative overflow-hidden rounded-[1.75rem] bg-[linear-gradient(135deg,#050545_0%,#152175_58%,#2b52c5_100%)] p-5 text-white shadow-[0_14px_36px_-12px_rgba(5,5,69,0.3)]">
      <div className="relative flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex min-w-0 items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-white">
            <MapPin className={`size-3.5 shrink-0 ${status.pinClass}`} strokeWidth={2.2} />
            <span className="truncate">{status.label}</span>
            <span className="text-white/60">·</span>
            <span className="tabular-nums text-sky">{formatDuration(summary.todayMinutes)}</span>
          </span>

          <button
            type="button"
            onClick={() => run(open ? "out" : "in")}
            disabled={busy !== null}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-white px-4 font-heading text-xs font-bold text-navy shadow-sm transition-all hover:bg-arctic active:scale-[0.98] disabled:opacity-70"
          >
            {open ? (
              <>
                <LogOut className="size-3.5" strokeWidth={2.2} />
                <span>{busy === "out" ? "Checking out…" : "Check Out"}</span>
              </>
            ) : (
              <>
                <Clock className="size-3.5" strokeWidth={2.2} />
                <span>{busy === "in" ? "Locating…" : "Check In"}</span>
              </>
            )}
          </button>
        </div>

        {/* Weekly progress */}
        <div className="rounded-2xl bg-white/10 p-3.5 ring-1 ring-white/15">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-sky">This week&apos;s hours</span>
            <span className="text-xs font-semibold text-white/85 tabular-nums">
              {formatDuration(summary.weekMinutes)} / {formatDuration(summary.weekTargetMinutes)}
            </span>
          </div>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white/15">
            <div
              className="h-full rounded-full bg-[linear-gradient(90deg,#83C2F8,#04CA95)] transition-all duration-500"
              style={{ width: `${weekPct}%` }}
            />
          </div>
        </div>

        {/* Monthly snapshot */}
        <div>
          <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-white/65">
            {monthLabel} summary
          </p>
          <div className="grid grid-cols-4 gap-2">
            <div className="rounded-2xl bg-white/12 px-2.5 py-2.5 text-center ring-1 ring-white/10">
              <p className="font-heading text-lg font-bold leading-none text-white tabular-nums">{summary.presentDays}</p>
              <p className="mt-1 text-[11px] text-white/75">Present</p>
            </div>
            <div className="rounded-2xl bg-white/12 px-2.5 py-2.5 text-center ring-1 ring-white/10">
              <p className="font-heading text-lg font-bold leading-none text-sky tabular-nums">{summary.wfhDays}</p>
              <p className="mt-1 text-[11px] text-white/75">WFH</p>
            </div>
            <div className="rounded-2xl bg-white/12 px-2.5 py-2.5 text-center ring-1 ring-white/10">
              <p className="font-heading text-lg font-bold leading-none text-emerald tabular-nums">
                {summary.onTimePct !== null ? `${summary.onTimePct}%` : "—"}
              </p>
              <p className="mt-1 text-[11px] text-white/75">On-time</p>
            </div>
            <div className="rounded-2xl bg-white/12 px-2.5 py-2.5 text-center ring-1 ring-white/10">
              <p className={`font-heading text-lg font-bold leading-none tabular-nums ${summary.missedCount > 0 ? "text-coral" : "text-white"}`}>
                {summary.missedCount}
              </p>
              <p className="mt-1 text-[11px] text-white/75">Missed</p>
            </div>
          </div>
        </div>

        {feedback && (
          <p
            role={feedback.tone === "danger" ? "alert" : "status"}
            className={`rounded-2xl px-4 py-2.5 text-xs font-medium ${
              feedback.tone === "success" ? "bg-emerald/25 text-white" : "bg-coral/35 text-white"
            }`}
          >
            {feedback.text}
          </p>
        )}
      </div>

      {askConsent && (
        <LocationConsentSheet
          onClose={() => setAskConsent(false)}
          onAllowed={(at) => {
            setConsent(at);
            setAskConsent(false);
            void run("in", true);
          }}
        />
      )}
    </section>
  );
}

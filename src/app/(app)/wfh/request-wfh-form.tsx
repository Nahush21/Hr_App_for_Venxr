"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui";
import { formatDays } from "@/lib/leave";
import { countRequestDays, daysByMonth, monthName, todayIst, wfhLimitProblem, type Half } from "@/lib/requests";
import { createClient } from "@/lib/supabase/client";

const FIELD =
  "h-12 w-full rounded-2xl border border-lavender bg-arctic/60 px-4 text-sm text-graphite outline-none transition-all focus:border-navy focus:bg-white focus:ring-4 focus:ring-lavender/70";
const LABEL = "flex flex-col gap-2 text-sm font-bold text-navy";
const DATE = FIELD.replace("px-4", "px-3");

/** `used`: pending + approved WFH days per month ("YYYY-MM"); `limit`: null = no limit; `holidays` don't count. */
export function RequestWfhForm({ limit, used, holidays }: { limit: number | null; used: Record<string, number>; holidays: string[] }) {
  const router = useRouter();
  const today = todayIst();
  const [start, setStart] = useState(today);
  const [end, setEnd] = useState(today);
  const [half, setHalf] = useState<Half>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const last = half ? start : end;
  const holidaySet = useMemo(() => new Set(holidays), [holidays]);
  const days = countRequestDays(start, last, half, holidaySet);
  const overLimit = wfhLimitProblem(limit, used, daysByMonth(start, last, half, holidaySet));
  const startMonth = start.slice(0, 7);
  const problem =
    days === 0 ? (half ? "A half day must be a single working day (not a weekend or holiday)." : "These dates are weekends or holidays: nothing to request.")
    : overLimit ? `You have ${formatDays(overLimit.left)} of WFH left in ${monthName(overLimit.month)} (limit ${limit} a month).`
    : null;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (problem || !reason.trim()) return;
    setBusy(true);
    setMessage(null);
    const { error } = await createClient().rpc("submit_wfh", { p_start: start, p_end: last, p_half: half, p_reason: reason.trim() });
    setBusy(false);
    if (error) return setMessage({ ok: false, text: error.message });
    setMessage({ ok: true, text: `Sent to your manager: ${formatDays(days)} of WFH.` });
    setReason("");
    router.refresh();
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <div className="grid grid-cols-3 gap-1.5 rounded-full bg-arctic p-1 ring-1 ring-lavender">
        {([[null, "Full day(s)"], ["first", "First half"], ["second", "Second half"]] as const).map(([value, label]) => (
          <button
            key={label}
            type="button"
            aria-pressed={half === value}
            onClick={() => setHalf(value)}
            className={`min-h-10 rounded-full px-2 text-xs font-bold transition-all ${
              half === value ? "bg-navy text-white shadow-sm" : "text-navy/75 hover:bg-white hover:text-navy"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className={`grid gap-3 ${half ? "grid-cols-1" : "grid-cols-2"}`}>
        <label className={LABEL}>
          {half ? "Date" : "From"}
          <input
            type="date"
            required
            min={today}
            value={start}
            onChange={(e) => {
              setStart(e.target.value);
              if (e.target.value > end) setEnd(e.target.value);
            }}
            className={DATE}
          />
        </label>
        {!half && (
          <label className={LABEL}>
            To
            <input type="date" required min={start} value={end} onChange={(e) => setEnd(e.target.value)} className={DATE} />
          </label>
        )}
      </div>

      <label className={LABEL}>
        Note
        <textarea
          required
          maxLength={500}
          rows={2}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="e.g. Working from home while awaiting a delivery"
          className="w-full rounded-2xl border border-lavender bg-arctic/60 px-4 py-3 text-sm text-graphite outline-none transition-all placeholder:text-graphite/40 focus:border-navy focus:bg-white focus:ring-4 focus:ring-lavender/70"
        />
      </label>

      <p
        className={`rounded-2xl px-4 py-3 text-xs font-semibold ${
          problem ? "bg-amber/20 text-[#7a5a00]" : "bg-lavender/75 text-navy"
        }`}
        aria-live="polite"
      >
        {problem ??
          `${formatDays(days)} of WFH${
            limit === null ? "" : ` · ${formatDays(Math.max(limit - (used[startMonth] ?? 0) - (daysByMonth(start, last, half, holidaySet).get(startMonth) ?? 0), 0))} left in ${monthName(startMonth)} after this`
          }. Approved days let you check in from anywhere.`}
      </p>

      {message && (
        <p
          role={message.ok ? "status" : "alert"}
          className={`rounded-2xl px-4 py-3 text-xs font-semibold ${message.ok ? "bg-emerald/15 text-[#02664b]" : "bg-coral/20 text-[#a3202a]"}`}
        >
          {message.text}
        </p>
      )}

      <Button type="submit" disabled={busy || Boolean(problem) || !reason.trim()} className="h-12 w-full">
        {busy ? "Sending…" : "Send for approval"}
      </Button>
    </form>
  );
}

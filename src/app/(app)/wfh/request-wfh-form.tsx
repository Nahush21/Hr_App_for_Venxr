"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui";
import { formatDays } from "@/lib/leave";
import { countRequestDays, daysByMonth, monthName, todayIst, wfhLimitProblem, type Half } from "@/lib/requests";
import { createClient } from "@/lib/supabase/client";

const FIELD = "h-12 w-full rounded-2xl border border-periwinkle bg-white px-4 text-base text-graphite outline-none focus:border-navy";
const LABEL = "flex flex-col gap-1 text-sm font-medium text-navy";
// Date inputs get less side padding so "12/10/2026" fits two-up on a phone.
const DATE = FIELD.replace("px-4", "px-2");

/** `used`: pending + approved WFH days per month ("YYYY-MM"); `limit`: null = no limit. */
export function RequestWfhForm({ limit, used }: { limit: number | null; used: Record<string, number> }) {
  const router = useRouter();
  const today = todayIst();
  const [start, setStart] = useState(today);
  const [end, setEnd] = useState(today);
  const [half, setHalf] = useState<Half>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const last = half ? start : end;
  const days = countRequestDays(start, last, half);
  const overLimit = wfhLimitProblem(limit, used, daysByMonth(start, last, half));
  const startMonth = start.slice(0, 7);
  const problem =
    days === 0 ? (half ? "A half day must be a single weekday." : "Pick weekdays: these dates have none.")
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
    <form onSubmit={submit} className="flex flex-col gap-3">
      <div className="grid grid-cols-3 gap-2">
        {([[null, "Full day(s)"], ["first", "First half"], ["second", "Second half"]] as const).map(([value, label]) => (
          <button
            key={label}
            type="button"
            aria-pressed={half === value}
            onClick={() => setHalf(value)}
            className={`min-h-11 rounded-full border px-2 text-xs font-bold ${half === value ? "border-navy bg-navy text-white" : "border-navy/30 bg-white text-navy"}`}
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
        Reason for your manager
        <textarea
          required
          maxLength={500}
          rows={2}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="e.g. Plumber visiting in the morning"
          className="w-full rounded-2xl border border-periwinkle bg-white px-4 py-3 text-base text-graphite outline-none focus:border-navy"
        />
      </label>

      <p className={`rounded-2xl px-4 py-3 text-sm ${problem ? "bg-amber/25 text-[#7a5a00]" : "bg-lavender text-navy"}`} aria-live="polite">
        {problem ??
          `${formatDays(days)} of WFH${
            limit === null ? "" : ` · ${formatDays(Math.max(limit - (used[startMonth] ?? 0) - (daysByMonth(start, last, half).get(startMonth) ?? 0), 0))} left in ${monthName(startMonth)} after this`
          }. Approved days let you check in from anywhere.`}
      </p>

      {message && (
        <p role={message.ok ? "status" : "alert"} className={`rounded-2xl px-4 py-3 text-sm ${message.ok ? "bg-emerald/15 text-[#02664b]" : "bg-coral/20 text-[#a3202a]"}`}>
          {message.text}
        </p>
      )}

      <Button type="submit" disabled={busy || Boolean(problem) || !reason.trim()}>
        {busy ? "Sending…" : "Request WFH"}
      </Button>
    </form>
  );
}

"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui";
import { formatDays } from "@/lib/leave";
import { countRequestDays, todayIst, type Half } from "@/lib/requests";
import { createClient } from "@/lib/supabase/client";

export type LeaveOption = { id: string; name: string; remaining: number; pending: number };

const FIELD =
  "h-12 w-full rounded-2xl border border-lavender bg-arctic/60 px-4 text-sm text-graphite outline-none transition-all focus:border-navy focus:bg-white focus:ring-4 focus:ring-lavender/70";
const LABEL = "flex flex-col gap-2 text-sm font-bold text-navy";
const DATE = FIELD.replace("px-4", "px-3");

/** `holidays`: company holiday dates (YYYY-MM-DD), which don't count as leave days. */
export function ApplyLeaveForm({ options, holidays }: { options: LeaveOption[]; holidays: string[] }) {
  const router = useRouter();
  const [typeId, setTypeId] = useState(options[0]?.id ?? "");
  const [start, setStart] = useState(todayIst());
  const [end, setEnd] = useState(todayIst());
  const [half, setHalf] = useState<Half>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const holidaySet = useMemo(() => new Set(holidays), [holidays]);
  const type = options.find((o) => o.id === typeId);
  const days = countRequestDays(start, half ? start : end, half, holidaySet);
  const available = type ? Math.max(type.remaining - type.pending, 0) : 0;
  const problem =
    !type ? "Pick a leave type."
    : days === 0 ? (half ? "A half day must be a single working day (not a weekend or holiday)." : "These dates are weekends or holidays: nothing to apply for.")
    : days > available ? `You have ${formatDays(available)} of ${type.name} left${type.pending ? ` after ${formatDays(type.pending)} already pending` : ""}.`
    : null;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (problem || !reason.trim()) return;
    setBusy(true);
    setMessage(null);
    const { error } = await createClient().rpc("submit_leave", {
      p_leave_type_id: typeId,
      p_start: start,
      p_end: half ? start : end,
      p_half: half,
      p_reason: reason.trim(),
    });
    setBusy(false);
    if (error) return setMessage({ ok: false, text: error.message });
    setMessage({ ok: true, text: `Sent to your manager: ${formatDays(days)} of ${type!.name}.` });
    setReason("");
    router.refresh();
  }

  if (options.length === 0) {
    return <p className="text-sm text-graphite/65">HR hasn&apos;t set up your leave balance yet, so you can&apos;t apply.</p>;
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <label className={LABEL}>
        Leave type
        <select value={typeId} onChange={(e) => setTypeId(e.target.value)} className={FIELD}>
          {options.map((o) => (
            <option key={o.id} value={o.id}>
              {o.name} · {formatDays(Math.max(o.remaining - o.pending, 0))} available
            </option>
          ))}
        </select>
      </label>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-bold text-navy">Length</legend>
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
      </fieldset>

      <div className={`grid gap-3 ${half ? "grid-cols-1" : "grid-cols-2"}`}>
        <label className={LABEL}>
          {half ? "Date" : "From"}
          <input
            type="date"
            required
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
            <input type="date" required value={end} min={start} onChange={(e) => setEnd(e.target.value)} className={DATE} />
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
          placeholder="e.g. Family function in Nashik"
          className="w-full rounded-2xl border border-lavender bg-arctic/60 px-4 py-3 text-sm text-graphite outline-none transition-all placeholder:text-graphite/40 focus:border-navy focus:bg-white focus:ring-4 focus:ring-lavender/70"
        />
      </label>

      <p
        className={`rounded-2xl px-4 py-3 text-xs font-semibold ${
          problem ? "bg-amber/20 text-[#7a5a00]" : "bg-lavender/75 text-navy"
        }`}
        aria-live="polite"
      >
        {problem ?? `${formatDays(days)} of ${type!.name} · ${formatDays(available - days)} left after this.`}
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

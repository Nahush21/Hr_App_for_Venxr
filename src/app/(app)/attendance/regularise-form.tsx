"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui";
import { regularisationLimitProblem } from "@/lib/attendance";
import { createClient } from "@/lib/supabase/client";

export type FixableDay = { date: string; label: string };

const FIELD =
  "h-12 w-full rounded-2xl border border-lavender bg-arctic/60 px-4 text-sm text-graphite outline-none transition-all focus:border-navy focus:bg-white focus:ring-4 focus:ring-lavender/70";
const LABEL = "flex flex-col gap-2 text-sm font-bold text-navy";

/**
 * Fix a past day's attendance (missed or late punch). Without `employee` it asks HR to
 * approve the fix; with `employee`, HR applies the correction to that person directly.
 */
export function RegulariseForm({
  days,
  initialDate,
  employee,
  limit,
}: {
  days: FixableDay[];
  initialDate?: string;
  employee?: { id: string; firstName: string };
  /** The monthly cap for employee requests and what's used per "YYYY-MM". */
  limit?: { cap: number | null; used: Record<string, number> };
}) {
  const router = useRouter();
  const [date, setDate] = useState(initialDate && days.some((d) => d.date === initialDate) ? initialDate : (days[0]?.date ?? ""));
  const [checkIn, setCheckIn] = useState("09:30");
  const [checkOut, setCheckOut] = useState("18:30");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const problem = !date
    ? "Pick a day."
    : (limit && regularisationLimitProblem(limit.cap, limit.used, date)) ||
      (checkOut <= checkIn ? "Check-out must be after check-in." : null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (problem || !reason.trim()) return;
    setBusy(true);
    setMessage(null);
    const times = { p_date: date, p_in: checkIn, p_out: checkOut, p_reason: reason.trim() };
    const { error } = employee
      ? await createClient().rpc("hr_regularise", { p_employee: employee.id, ...times })
      : await createClient().rpc("submit_regularisation", times);
    setBusy(false);
    if (error) return setMessage({ ok: false, text: error.message });
    setMessage({
      ok: true,
      text: employee
        ? `Saved. ${employee.firstName}'s day now shows ${checkIn} – ${checkOut}, and they've been notified.`
        : "Sent to HR. The day updates when HR approves it.",
    });
    setReason("");
    router.refresh();
  }

  return (
    <form id="fix" onSubmit={submit} className="flex flex-col gap-4">
      <label className={LABEL}>
        Day
        <select
          value={date}
          onChange={(e) => {
            setDate(e.target.value);
            // HR's page shows what was recorded on the chosen day, so reload it for that day.
            if (employee) router.replace(`/attendance/correct?employee=${employee.id}&date=${e.target.value}`);
          }}
          className={FIELD}
        >
          {days.map((d) => (
            <option key={d.date} value={d.date}>
              {d.label}
            </option>
          ))}
        </select>
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className={LABEL}>
          {employee ? "Check-in" : "Actual check-in"}
          <input type="time" required value={checkIn} onChange={(e) => setCheckIn(e.target.value)} className={FIELD} />
        </label>
        <label className={LABEL}>
          {employee ? "Check-out" : "Actual check-out"}
          <input type="time" required value={checkOut} onChange={(e) => setCheckOut(e.target.value)} className={FIELD} />
        </label>
      </div>
      <label className={LABEL}>
        {employee ? "Reason for the correction" : "What happened?"}
        <textarea
          required
          maxLength={500}
          rows={2}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder={employee ? "e.g. Badge log shows 09:40" : "e.g. Forgot to check out"}
          className="w-full rounded-2xl border border-lavender bg-arctic/60 px-4 py-3 text-sm text-graphite outline-none transition-all placeholder:text-graphite/40 focus:border-navy focus:bg-white focus:ring-4 focus:ring-lavender/70"
        />
      </label>
      {problem && <p className="rounded-2xl bg-amber/20 px-4 py-3 text-xs font-semibold text-[#7a5a00]">{problem}</p>}
      {message && (
        <p
          role={message.ok ? "status" : "alert"}
          className={`rounded-2xl px-4 py-3 text-xs font-semibold ${message.ok ? "bg-emerald/15 text-[#02664b]" : "bg-coral/20 text-[#a3202a]"}`}
        >
          {message.text}
        </p>
      )}
      <Button type="submit" disabled={busy || Boolean(problem) || !reason.trim()} className="h-12 w-full">
        {busy ? (employee ? "Saving…" : "Sending…") : employee ? "Save correction" : "Send to HR"}
      </Button>
    </form>
  );
}

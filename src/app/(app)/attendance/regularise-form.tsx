"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui";
import { createClient } from "@/lib/supabase/client";

export type FixableDay = { date: string; label: string };

const FIELD = "h-12 w-full rounded-2xl border border-periwinkle bg-white px-4 text-base text-graphite outline-none focus:border-navy";
const LABEL = "flex flex-col gap-1 text-sm font-medium text-navy";

/** Ask the manager to correct a past day's attendance (missed or late punch). */
export function RegulariseForm({ days, initialDate }: { days: FixableDay[]; initialDate?: string }) {
  const router = useRouter();
  const [date, setDate] = useState(initialDate && days.some((d) => d.date === initialDate) ? initialDate : (days[0]?.date ?? ""));
  const [checkIn, setCheckIn] = useState("09:30");
  const [checkOut, setCheckOut] = useState("18:30");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const problem = !date ? "Pick a day." : checkOut <= checkIn ? "Check-out must be after check-in." : null;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (problem || !reason.trim()) return;
    setBusy(true);
    setMessage(null);
    const { error } = await createClient().rpc("submit_regularisation", {
      p_date: date,
      p_in: checkIn,
      p_out: checkOut,
      p_reason: reason.trim(),
    });
    setBusy(false);
    if (error) return setMessage({ ok: false, text: error.message });
    setMessage({ ok: true, text: "Sent to your manager. The day updates when they approve." });
    setReason("");
    router.refresh();
  }

  return (
    <form id="fix" onSubmit={submit} className="flex flex-col gap-3">
      <label className={LABEL}>
        Day
        <select value={date} onChange={(e) => setDate(e.target.value)} className={FIELD}>
          {days.map((d) => (
            <option key={d.date} value={d.date}>
              {d.label}
            </option>
          ))}
        </select>
      </label>
      <div className="grid grid-cols-2 gap-3">
        <label className={LABEL}>
          Actual check-in
          <input type="time" required value={checkIn} onChange={(e) => setCheckIn(e.target.value)} className={FIELD} />
        </label>
        <label className={LABEL}>
          Actual check-out
          <input type="time" required value={checkOut} onChange={(e) => setCheckOut(e.target.value)} className={FIELD} />
        </label>
      </div>
      <label className={LABEL}>
        What happened?
        <textarea
          required
          maxLength={500}
          rows={2}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="e.g. Forgot to check out"
          className="w-full rounded-2xl border border-periwinkle bg-white px-4 py-3 text-base text-graphite outline-none focus:border-navy"
        />
      </label>
      {problem && <p className="rounded-2xl bg-amber/25 px-4 py-3 text-sm text-[#7a5a00]">{problem}</p>}
      {message && (
        <p role={message.ok ? "status" : "alert"} className={`rounded-2xl px-4 py-3 text-sm ${message.ok ? "bg-emerald/15 text-[#02664b]" : "bg-coral/20 text-[#a3202a]"}`}>
          {message.text}
        </p>
      )}
      <Button type="submit" disabled={busy || Boolean(problem) || !reason.trim()}>
        {busy ? "Sending…" : "Ask to fix this day"}
      </Button>
    </form>
  );
}

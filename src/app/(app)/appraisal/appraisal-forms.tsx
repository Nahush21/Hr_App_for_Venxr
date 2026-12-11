"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui";
import { cycleLabel, parseReview, RATING_LABEL, windowEnd, type FyHalf } from "@/lib/appraisal";
import { createClient } from "@/lib/supabase/client";

const INPUT =
  "h-11 w-full rounded-2xl border border-periwinkle/80 bg-arctic/70 px-3.5 text-sm text-graphite outline-none transition-all focus:border-navy focus:bg-white focus:ring-4 focus:ring-lavender/70";
const LABEL = "flex flex-col gap-1.5 text-xs font-semibold uppercase tracking-wider text-navy/70";
const ERROR = "rounded-2xl bg-amber/20 px-4 py-3 text-xs font-semibold text-[#7a5a00]";

function useRpc() {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  async function call(action: string, fn: string, args: Record<string, unknown>, confirmText?: string): Promise<boolean> {
    if (confirmText && !confirm(confirmText)) return false;
    setBusy(action);
    setError(null);
    const { error: rpcError } = await createClient().rpc(fn, args);
    setBusy(null);
    if (rpcError) {
      setError(rpcError.message);
      return false;
    }
    router.refresh();
    return true;
  }
  return { busy, error, setError, call };
}

/** HR: schedule a cycle (a week or a month of reviews), or change the dates of one. */
export function ScheduleCycleForm({
  halves,
  initial,
}: {
  halves: { fy: number; half: FyHalf; taken: boolean }[];
  initial?: { fy: number; half: FyHalf; from: string; to: string; note: string | null };
}) {
  const { busy, error, setError, call } = useRpc();
  const firstFree = halves.find((h) => !h.taken) ?? halves[0]!;
  const [half, setHalf] = useState(initial ? `${initial.fy}|${initial.half}` : `${firstFree.fy}|${firstFree.half}`);
  const [from, setFrom] = useState(initial?.from ?? "");
  const [to, setTo] = useState(initial?.to ?? "");
  const [done, setDone] = useState<string | null>(null);

  async function submit(form: FormData) {
    setDone(null);
    const [fy, h] = half.split("|") as [string, FyHalf];
    if (!from || !to) return setError("Pick when the review window starts and ends.");
    const ok = await call("save", "schedule_appraisal_cycle", {
      p_fy: Number(fy),
      p_half: h,
      p_from: from,
      p_to: to,
      p_note: String(form.get("note") ?? "") || null,
    });
    if (ok) setDone(initial ? "Dates updated. Everyone in the cycle was told." : "Scheduled. Everyone in the cycle was told, and the dates are on their calendars.");
  }

  return (
    <form action={submit} className="flex flex-col gap-3">
      {!initial && (
        <label className={LABEL}>
          Cycle
          <select value={half} onChange={(e) => setHalf(e.target.value)} className={INPUT}>
            {halves.map((h) => (
              <option key={`${h.fy}|${h.half}`} value={`${h.fy}|${h.half}`} disabled={h.taken}>
                {cycleLabel(h.fy, h.half)}
                {h.taken ? " · already scheduled" : ""}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="grid grid-cols-2 gap-3">
        <label className={LABEL}>
          Reviews start
          <input
            type="date"
            required
            value={from}
            onChange={(e) => {
              setFrom(e.target.value);
              if (e.target.value && (!to || to < e.target.value)) setTo(windowEnd(e.target.value, "week"));
            }}
            className={INPUT}
          />
        </label>
        <label className={LABEL}>
          Reviews end
          <input type="date" required value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} className={INPUT} />
        </label>
      </div>
      {from && (
        <div className="flex gap-2">
          {(["week", "month"] as const).map((len) => (
            <button
              key={len}
              type="button"
              onClick={() => setTo(windowEnd(from, len))}
              className={`rounded-full px-3.5 py-1.5 text-xs font-bold ring-1 ${to === windowEnd(from, len) ? "bg-navy text-white ring-navy" : "bg-white text-navy ring-lavender"}`}
            >
              A {len}
            </button>
          ))}
        </div>
      )}
      <label className={LABEL}>
        Note to everyone (optional)
        <input name="note" maxLength={300} defaultValue={initial?.note ?? ""} placeholder="e.g. Self-reviews first week, manager reviews second" className={INPUT} />
      </label>
      {error && <p className={ERROR}>{error}</p>}
      {done && (
        <p role="status" className="rounded-2xl bg-emerald/15 px-4 py-3 text-xs font-semibold text-[#02664b]">
          {done}
        </p>
      )}
      <Button disabled={busy !== null} className="self-start">
        {busy ? "Saving…" : initial ? "Save dates" : "Schedule cycle"}
      </Button>
    </form>
  );
}

/** HR: close a cycle (results become visible) or cancel one nobody has started. */
export function CycleAdminActions({ cycleId, label, canCancel }: { cycleId: string; label: string; canCancel: boolean }) {
  const { busy, error, call } = useRpc();
  const router = useRouter();
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2">
        <Button
          onClick={() => call("close", "close_appraisal_cycle", { p_cycle: cycleId }, `Close ${label}? Reviews can't be submitted after this, and everyone sees their result.`)}
          disabled={busy !== null}
        >
          {busy === "close" ? "Closing…" : "Close cycle"}
        </Button>
        {canCancel && (
          <Button
            variant="danger"
            onClick={async () => {
              if (await call("cancel", "cancel_appraisal_cycle", { p_cycle: cycleId }, `Cancel ${label}? It disappears from everyone's calendar.`)) router.replace("/appraisal");
            }}
            disabled={busy !== null}
          >
            {busy === "cancel" ? "Cancelling…" : "Cancel cycle"}
          </Button>
        )}
      </div>
      {error && <p className={ERROR}>{error}</p>}
    </div>
  );
}

/** Self-review (mode "self") or the direct manager's review of a report (mode "manager"). Final once sent. */
export function ReviewForm({ cycleId, employeeId, mode, firstName }: { cycleId: string; employeeId?: string; mode: "self" | "manager"; firstName?: string }) {
  const { busy, error, setError, call } = useRpc();
  const [rating, setRating] = useState("");

  async function submit(form: FormData) {
    const parsed = parseReview(rating, String(form.get("comment") ?? ""));
    if (!parsed.ok) return setError(parsed.error);
    const confirmText = "Submit? You can't change it afterwards.";
    if (mode === "self") await call("send", "submit_self_review", { p_cycle: cycleId, p_rating: parsed.rating, p_comment: parsed.comment }, confirmText);
    else await call("send", "submit_manager_review", { p_cycle: cycleId, p_employee: employeeId, p_rating: parsed.rating, p_comment: parsed.comment }, confirmText);
  }

  return (
    <form action={submit} className="flex flex-col gap-3">
      <fieldset>
        <legend className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-navy/70">
          {mode === "self" ? "How did your half-year go?" : `Your rating for ${firstName ?? "them"}`}
        </legend>
        <div className="grid grid-cols-5 gap-1.5">
          {[1, 2, 3, 4, 5].map((r) => (
            <label
              key={r}
              className={`flex cursor-pointer flex-col items-center gap-0.5 rounded-2xl px-1 py-2 text-center ring-1 ${String(r) === rating ? "bg-navy text-white ring-navy" : "bg-white text-navy ring-lavender hover:ring-periwinkle"}`}
            >
              <input type="radio" name="rating" value={r} checked={String(r) === rating} onChange={() => setRating(String(r))} className="sr-only" />
              <span className="font-heading text-lg font-bold">{r}</span>
              <span className="text-[10px] font-semibold leading-tight">{RATING_LABEL[r]}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <label className={LABEL}>
        {mode === "self" ? "What went well, and what you'd improve" : "Feedback"}
        <textarea
          name="comment"
          required
          rows={4}
          maxLength={2000}
          className="w-full rounded-2xl border border-periwinkle/80 bg-arctic/70 px-3.5 py-3 text-sm normal-case tracking-normal text-graphite outline-none focus:border-navy focus:bg-white focus:ring-4 focus:ring-lavender/70"
        />
      </label>
      {error && <p className={ERROR}>{error}</p>}
      <Button disabled={busy !== null} className="self-start">
        {busy ? "Submitting…" : mode === "self" ? "Submit self-review" : "Submit review"}
      </Button>
    </form>
  );
}

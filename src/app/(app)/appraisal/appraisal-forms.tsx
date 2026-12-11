"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui";
import { cycleLabel, DEFAULT_RATING_LABELS, parseRatingLabels, parseReview, ratingLabel, windowEnd, type FyHalf } from "@/lib/appraisal";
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

/**
 * HR: schedule a cycle (a week or a month of reviews), or change one: dates, who takes part
 * (everyone or some departments; fixed once reviews start) and the names of ratings 1–5.
 */
export function ScheduleCycleForm({
  halves,
  departments,
  initial,
}: {
  halves: { fy: number; half: FyHalf; taken: boolean }[];
  /** Departments of active people, to choose participants from. */
  departments: string[];
  initial?: {
    fy: number;
    half: FyHalf;
    from: string;
    to: string;
    note: string | null;
    departments: string[] | null;
    labels: string[];
    /** Someone has started a review: participants can't change. */
    started: boolean;
  };
}) {
  const { busy, error, setError, call } = useRpc();
  const firstFree = halves.find((h) => !h.taken) ?? halves[0]!;
  const [half, setHalf] = useState(initial ? `${initial.fy}|${initial.half}` : `${firstFree.fy}|${firstFree.half}`);
  const [from, setFrom] = useState(initial?.from ?? "");
  const [to, setTo] = useState(initial?.to ?? "");
  const [done, setDone] = useState<string | null>(null);
  const [everyone, setEveryone] = useState(!initial?.departments);
  const [picked, setPicked] = useState<string[]>(initial?.departments ?? []);
  const [labels, setLabels] = useState<string[]>(initial?.labels ?? DEFAULT_RATING_LABELS);
  // Departments named on the cycle stay choosable even if nobody active is in them any more.
  const options = [...new Set([...departments, ...(initial?.departments ?? [])])].sort();

  async function submit(form: FormData) {
    setDone(null);
    const [fy, h] = half.split("|") as [string, FyHalf];
    if (!from || !to) return setError("Pick when the review window starts and ends.");
    if (!everyone && picked.length === 0) return setError("Pick at least one department, or choose Everyone.");
    const parsed = parseRatingLabels(labels);
    if (!parsed.ok) return setError(parsed.error);
    const ok = await call("save", "schedule_appraisal_cycle", {
      p_fy: Number(fy),
      p_half: h,
      p_from: from,
      p_to: to,
      p_note: String(form.get("note") ?? "") || null,
      p_departments: everyone ? null : picked,
      p_labels: parsed.labels,
    });
    if (ok) setDone(initial ? "Saved. Everyone in the cycle was told." : "Scheduled. Everyone in the cycle was told, and the dates are on their calendars.");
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
      <fieldset disabled={initial?.started} className="flex flex-col gap-2">
        <legend className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-navy/70">Who takes part</legend>
        <div className="flex flex-wrap gap-2">
          {[true, false].map((all) => (
            <button
              key={String(all)}
              type="button"
              onClick={() => setEveryone(all)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-bold ring-1 disabled:opacity-60 ${everyone === all ? "bg-navy text-white ring-navy" : "bg-white text-navy ring-lavender"}`}
            >
              {all ? "Everyone" : "Some departments"}
            </button>
          ))}
        </div>
        {!everyone &&
          (options.length === 0 ? (
            <p className="text-xs text-graphite/65">Nobody has a department yet. Add departments under Admin → Employees first.</p>
          ) : (
            <div className="flex flex-wrap gap-x-4 gap-y-2">
              {options.map((d) => (
                <label key={d} className="flex items-center gap-2 text-sm text-graphite">
                  <input
                    type="checkbox"
                    checked={picked.includes(d)}
                    onChange={(e) => setPicked((p) => (e.target.checked ? [...p, d] : p.filter((x) => x !== d)))}
                    className="size-4 accent-navy"
                  />
                  {d}
                </label>
              ))}
            </div>
          ))}
        <p className="text-xs text-graphite/60">
          {initial?.started
            ? "Reviews have started, so the people taking part are fixed."
            : "People who joined after the half ends, and the super-admin account, are never included."}
        </p>
      </fieldset>
      <details className="rounded-2xl bg-arctic/60 px-3.5 py-2.5 ring-1 ring-lavender" open={initial?.labels.some((l, i) => l !== DEFAULT_RATING_LABELS[i])}>
        <summary className="cursor-pointer text-xs font-semibold uppercase tracking-wider text-navy/70">Rating scale (1–5)</summary>
        <div className="mt-2.5 flex flex-col gap-2">
          {labels.map((l, i) => (
            <label key={i} className="flex items-center gap-2.5 text-sm">
              <span className="w-4 shrink-0 font-heading font-bold text-navy">{i + 1}</span>
              <input
                value={l}
                maxLength={40}
                aria-label={`Name for rating ${i + 1}`}
                onChange={(e) => setLabels((all) => all.map((x, j) => (j === i ? e.target.value : x)))}
                className={INPUT}
              />
            </label>
          ))}
        </div>
      </details>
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
        {busy ? "Saving…" : initial ? "Save changes" : "Schedule cycle"}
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
export function ReviewForm({
  cycleId,
  employeeId,
  mode,
  firstName,
  labels,
}: {
  cycleId: string;
  employeeId?: string;
  mode: "self" | "manager";
  firstName?: string;
  /** The cycle's names for ratings 1–5. */
  labels: string[];
}) {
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
              <span className="text-[10px] font-semibold leading-tight">{ratingLabel(labels, r)}</span>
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

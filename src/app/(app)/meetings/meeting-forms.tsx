"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui";
import { DURATIONS, parseMeeting } from "@/lib/meetings";
import { createClient } from "@/lib/supabase/client";

const INPUT =
  "h-11 w-full min-w-0 max-w-full appearance-none rounded-2xl border border-periwinkle/80 bg-arctic/70 px-3.5 text-sm text-graphite outline-none transition-all focus:border-navy focus:bg-white focus:ring-4 focus:ring-lavender/70";
const LABEL = "flex min-w-0 flex-col gap-1.5 text-xs font-semibold uppercase tracking-wider text-navy/70";

/** Propose a time to my manager or one of my direct reports. */
export function ScheduleMeetingForm({ partners, today }: { partners: { id: string; name: string; relation: string }[]; today: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);

  async function submit(form: FormData) {
    setError(null);
    setSent(null);
    const withId = String(form.get("with") ?? "");
    const parsed = parseMeeting({
      date: String(form.get("date") ?? ""),
      time: String(form.get("time") ?? ""),
      minutes: String(form.get("minutes") ?? ""),
      agenda: String(form.get("agenda") ?? ""),
    });
    if (!withId) return setError("Pick who the 1:1 is with.");
    if (!parsed.ok) return setError(parsed.error);
    setBusy(true);
    const { error: rpcError } = await createClient().rpc("propose_one_on_one", {
      p_with: withId,
      p_starts: parsed.startsAt,
      p_minutes: parsed.minutes,
      p_agenda: parsed.agenda,
    });
    setBusy(false);
    if (rpcError) return setError(rpcError.message);
    const name = partners.find((p) => p.id === withId)?.name.split(" ")[0] ?? "They";
    setSent(`Sent. ${name} will be notified, and it goes on both calendars once they accept.`);
    router.refresh();
  }

  return (
    <form action={submit} className="flex flex-col gap-3">
      <label className={LABEL}>
        With
        <select name="with" required defaultValue={partners.length === 1 ? partners[0]!.id : ""} className={INPUT}>
          {partners.length > 1 && <option value="">Choose a person</option>}
          {partners.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} · {p.relation}
            </option>
          ))}
        </select>
      </label>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <label className={LABEL}>
          Date
          <input type="date" name="date" required min={today} className={INPUT} />
        </label>
        <label className={LABEL}>
          Time (IST)
          <input type="time" name="time" required step={900} defaultValue="10:00" className={INPUT} />
        </label>
        <label className={LABEL}>
          Length
          <select name="minutes" defaultValue="30" className={INPUT}>
            {DURATIONS.map((m) => (
              <option key={m} value={m}>
                {m < 60 ? `${m} min` : m === 60 ? "1 hour" : "1½ hours"}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className={LABEL}>
        Agenda (optional)
        <input name="agenda" maxLength={300} placeholder="e.g. Goals for next quarter" className={INPUT} />
      </label>
      {error && <p className="rounded-2xl bg-amber/20 px-4 py-3 text-xs font-semibold text-[#7a5a00]">{error}</p>}
      {sent && (
        <p role="status" className="rounded-2xl bg-emerald/15 px-4 py-3 text-xs font-semibold text-[#02664b]">
          {sent}
        </p>
      )}
      <Button disabled={busy} className="self-start">
        {busy ? "Sending…" : "Send invite"}
      </Button>
    </form>
  );
}

/** Accept / decline an invite I received, or cancel one either of us made. */
export function MeetingActions({ id, canAnswer, firstName }: { id: string; canAnswer: boolean; firstName: string }) {
  const router = useRouter();
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function call(action: string, fn: string, args: Record<string, unknown>, confirmText?: string) {
    if (confirmText && !confirm(confirmText)) return;
    setBusy(action);
    setError(null);
    const { error: rpcError } = await createClient().rpc(fn, args);
    setBusy(null);
    if (rpcError) return setError(rpcError.message);
    setNote("");
    router.refresh();
  }

  const text = note.trim() || null;
  return (
    <div className="mt-3 flex flex-col gap-2 border-t border-lavender/70 pt-3">
      <input
        value={note}
        onChange={(e) => setNote(e.target.value)}
        maxLength={200}
        placeholder={canAnswer ? "Note (optional), e.g. suggest another time" : "Reason (optional)"}
        aria-label="Note"
        className="h-10 rounded-2xl border border-periwinkle/80 bg-arctic/70 px-3.5 text-sm outline-none focus:border-navy focus:bg-white"
      />
      <div className="flex flex-wrap gap-2">
        {canAnswer && (
          <>
            <Button onClick={() => call("accept", "respond_one_on_one", { p_id: id, p_accept: true, p_note: text })} disabled={busy !== null}>
              {busy === "accept" ? "Accepting…" : "Accept"}
            </Button>
            <Button variant="secondary" onClick={() => call("decline", "respond_one_on_one", { p_id: id, p_accept: false, p_note: text })} disabled={busy !== null}>
              {busy === "decline" ? "Declining…" : "Decline"}
            </Button>
          </>
        )}
        {!canAnswer && (
          <Button
            variant="danger"
            onClick={() => call("cancel", "cancel_one_on_one", { p_id: id, p_note: text }, `Cancel this 1:1? ${firstName} will be notified.`)}
            disabled={busy !== null}
          >
            {busy === "cancel" ? "Cancelling…" : "Cancel 1:1"}
          </Button>
        )}
      </div>
      {error && <p className="text-xs font-semibold text-[#a3202a]">{error}</p>}
    </div>
  );
}

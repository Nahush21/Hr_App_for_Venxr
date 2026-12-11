"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui";
import { createClient } from "@/lib/supabase/client";

const INPUT =
  "h-11 w-full rounded-2xl border border-periwinkle/80 bg-arctic/70 px-3.5 text-sm text-graphite outline-none transition-all focus:border-navy focus:bg-white focus:ring-4 focus:ring-lavender/70";
const LABEL = "flex flex-col gap-1.5 text-xs font-semibold uppercase tracking-wider text-navy/70";

export function AddHolidayForm({ min, max }: { min: string; max: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  async function submit(form: FormData) {
    setMessage(null);
    const day = String(form.get("day") ?? "");
    const name = String(form.get("name") ?? "").trim();
    if (!day) return setMessage({ ok: false, text: "Pick the date." });
    if (!name) return setMessage({ ok: false, text: "Give the holiday a name." });
    setBusy(true);
    const { data, error } = await createClient().rpc("save_holiday", { p_day: day, p_name: name });
    setBusy(false);
    if (error) return setMessage({ ok: false, text: error.message });
    const booked = Number(data ?? 0);
    setMessage({
      ok: true,
      text:
        booked > 0
          ? `Saved. ${booked} ${booked === 1 ? "person has" : "people have"} leave or WFH that day already; their requests aren't changed.`
          : "Saved. It's on everyone's calendar now.",
    });
    router.refresh();
  }

  return (
    <form action={submit} className="flex flex-col gap-3">
      <div className="grid gap-3 sm:grid-cols-[10rem_1fr_auto] sm:items-end">
        <label className={LABEL}>
          Date
          <input type="date" name="day" required min={min} max={max} className={INPUT} />
        </label>
        <label className={LABEL}>
          Name
          <input name="name" required maxLength={60} placeholder="e.g. Diwali" className={INPUT} />
        </label>
        <Button disabled={busy}>{busy ? "Saving…" : "Add holiday"}</Button>
      </div>
      <p className="text-xs text-graphite/60">Adding a date that&apos;s already listed renames it.</p>
      {message && (
        <p role="status" className={`text-sm ${message.ok ? "text-[#02664b]" : "text-[#a3202a]"}`}>
          {message.text}
        </p>
      )}
    </form>
  );
}

export function RemoveHolidayButton({ day, name }: { day: string; name: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function remove() {
    if (!window.confirm(`Remove ${name}? Leave applied from now on will count that day again.`)) return;
    setBusy(true);
    const { error } = await createClient().rpc("remove_holiday", { p_day: day });
    setBusy(false);
    if (error) return window.alert(error.message);
    router.refresh();
  }

  return (
    <button
      type="button"
      onClick={remove}
      disabled={busy}
      aria-label={`Remove ${name}`}
      className="flex size-9 shrink-0 items-center justify-center rounded-full text-graphite/60 hover:bg-arctic hover:text-[#a3202a] disabled:opacity-50"
    >
      <Trash2 className="size-4" strokeWidth={2} />
    </button>
  );
}

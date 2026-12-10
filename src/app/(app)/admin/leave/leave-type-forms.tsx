"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui";
import { MAX_QUOTA } from "@/lib/leave";

const INPUT =
  "h-11 rounded-2xl border border-periwinkle/80 bg-arctic/70 px-3.5 text-sm text-graphite outline-none transition-all focus:border-navy focus:bg-white focus:ring-4 focus:ring-lavender/70";
const LABEL = "flex flex-col gap-1.5 text-xs font-semibold uppercase tracking-wider text-navy/70";

/** New leave type: fixed days a year, or earned by days worked (with a yearly cap). */
export function AddLeaveTypeForm({ action }: { action: (formData: FormData) => Promise<void> }) {
  const [kind, setKind] = useState<"fixed" | "earned">("fixed");
  return (
    <form action={action} className="mt-4 flex flex-col gap-3 border-t border-lavender/80 pt-4">
      <fieldset className="flex flex-wrap gap-2">
        <legend className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-navy/70">New leave type</legend>
        {(
          [
            ["fixed", "Fixed days a year"],
            ["earned", "Earned by days worked"],
          ] as const
        ).map(([value, label]) => (
          <label
            key={value}
            className={`cursor-pointer rounded-full px-3.5 py-1.5 text-xs font-bold ring-1 ${kind === value ? "bg-navy text-white ring-navy" : "bg-white text-navy ring-lavender"}`}
          >
            <input type="radio" name="kind" value={value} checked={kind === value} onChange={() => setKind(value)} className="sr-only" />
            {label}
          </label>
        ))}
      </fieldset>
      <div className="flex flex-wrap items-end gap-3">
        <label className={`${LABEL} min-w-40 flex-1`}>
          Name
          <input name="name" required maxLength={40} placeholder={kind === "earned" ? "e.g. Earned" : "e.g. Casual"} className={INPUT} />
        </label>
        {kind === "earned" && (
          <>
            <label className={`${LABEL} w-24`}>
              Earn days
              <input name="earn" required inputMode="decimal" defaultValue="1" className={INPUT} />
            </label>
            <label className={`${LABEL} w-28`}>
              Per days worked
              <input name="per" required inputMode="numeric" defaultValue="30" className={INPUT} />
            </label>
          </>
        )}
        <label className={`${LABEL} w-28`}>
          {kind === "earned" ? "Max / yr" : "Days / yr"}
          <input name="quota" required inputMode="decimal" placeholder="12" className={INPUT} />
        </label>
        <Button className="min-h-11">Add</Button>
      </div>
      <p className="text-[11px] text-graphite/55">
        {kind === "earned"
          ? "Example: 1 day per 30 days worked. A day counts when it has a completed or corrected check-in. Balances grow automatically, up to the yearly maximum."
          : `Whole or half days, 0–${MAX_QUOTA}. New joiners get a prorated share.`}
      </p>
    </form>
  );
}

/** Removes a leave type after a confirmation. */
export function RemoveLeaveTypeButton({ action, id, name }: { action: (formData: FormData) => Promise<void>; id: string; name: string }) {
  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (!window.confirm(`Remove ${name}? Nobody will be able to apply for it. Past requests keep their history.`)) e.preventDefault();
      }}
    >
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="name" value={name} />
      <button
        type="submit"
        aria-label={`Remove ${name}`}
        title={`Remove ${name}`}
        className="flex size-9 items-center justify-center rounded-full text-[#a3202a] ring-1 ring-coral/50 transition-colors hover:bg-coral/10"
      >
        <Trash2 className="size-4" strokeWidth={2} />
      </button>
    </form>
  );
}

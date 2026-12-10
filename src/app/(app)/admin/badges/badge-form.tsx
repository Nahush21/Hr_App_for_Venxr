"use client";

import { useActionState, useState } from "react";
import { BADGE_ICONS, BADGE_ICON_KEYS, type BadgeIcon } from "@/lib/badges";
import { Button } from "@/components/ui";
import { saveBadge, type BadgeFormState } from "./actions";

const FIELD = "h-12 w-full rounded-2xl border border-periwinkle bg-white px-4 text-base text-graphite outline-none focus:border-navy";

export function BadgeForm({ badge }: { badge?: { id: string; name: string; description: string; icon: BadgeIcon } }) {
  const [state, action, pending] = useActionState<BadgeFormState, FormData>(saveBadge, { error: null, message: null });
  const [icon, setIcon] = useState<BadgeIcon>(badge?.icon ?? "award");

  return (
    <form action={action} className="flex flex-col gap-3">
      {badge && <input type="hidden" name="id" value={badge.id} />}
      <input type="hidden" name="icon" value={icon} />
      <label className="flex flex-col gap-1 text-sm font-medium text-navy">
        Name
        <input name="name" required minLength={2} maxLength={40} defaultValue={badge?.name} placeholder="e.g. Team player" className={FIELD} />
      </label>
      <label className="flex flex-col gap-1 text-sm font-medium text-navy">
        What it&apos;s for
        <input name="description" required maxLength={200} defaultValue={badge?.description} placeholder="e.g. Went out of their way to help the team" className={FIELD} />
      </label>
      <fieldset>
        <legend className="mb-1 text-sm font-medium text-navy">Icon</legend>
        <div className="flex flex-wrap gap-2">
          {BADGE_ICON_KEYS.map((key) => {
            const Icon = BADGE_ICONS[key];
            return (
              <button
                key={key}
                type="button"
                aria-label={key}
                aria-pressed={icon === key}
                onClick={() => setIcon(key)}
                className={`flex size-11 items-center justify-center rounded-full border ${icon === key ? "border-navy bg-lavender" : "border-periwinkle bg-white"}`}
              >
                <Icon className="size-5 text-navy" strokeWidth={2} />
              </button>
            );
          })}
        </div>
      </fieldset>
      {state.error && (
        <p role="alert" className="rounded-2xl bg-coral/20 px-4 py-3 text-sm text-[#a3202a]">
          {state.error}
        </p>
      )}
      {state.message && <p className="rounded-2xl bg-emerald/15 px-4 py-3 text-sm text-[#02664b]">{state.message}</p>}
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : badge ? "Save changes" : "Add badge"}
      </Button>
    </form>
  );
}

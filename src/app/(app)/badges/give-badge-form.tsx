"use client";

import { useActionState, useState } from "react";
import { useRouter } from "next/navigation";
import { BadgeMark } from "@/components/badge-chip";
import { Button } from "@/components/ui";
import type { BadgeIcon } from "@/lib/badges";
import { giveBadge, type GiveState } from "./actions";

export type BadgeOption = { id: string; name: string; icon: BadgeIcon; description: string };
export type PersonOption = { id: string; full_name: string; designation: string | null };

const FIELD = "h-12 w-full rounded-2xl border border-periwinkle bg-white px-4 text-base text-graphite outline-none focus:border-navy";
const LABEL = "flex flex-col gap-1 text-sm font-medium text-navy";

export function GiveBadgeForm({
  badges,
  people,
  canAward,
  preset,
}: {
  badges: BadgeOption[];
  people: PersonOption[];
  canAward: boolean;
  preset?: { badgeId: string; recipientId: string; citation: string; nominationId: string };
}) {
  const router = useRouter();
  const [state, action, pending] = useActionState<GiveState, FormData>(async (prev, form) => {
    const next = await giveBadge(prev, form);
    if (next.message) {
      setCitation("");
      router.refresh();
    }
    return next;
  }, { error: null, message: null });
  const [badgeId, setBadgeId] = useState(preset?.badgeId ?? badges[0]?.id ?? "");
  const [citation, setCitation] = useState(preset?.citation ?? "");
  const badge = badges.find((b) => b.id === badgeId);

  if (badges.length === 0 || people.length === 0) {
    return <p className="text-sm text-graphite/70">HR hasn&apos;t set up any badges yet.</p>;
  }

  return (
    <form action={action} className="flex flex-col gap-3">
      {preset && <input type="hidden" name="nomination_id" value={preset.nominationId} />}
      <fieldset>
        <legend className={`mb-1 ${LABEL}`}>Badge</legend>
        <div className="grid grid-cols-2 gap-2">
          {badges.map((b) => (
            <label
              key={b.id}
              className={`flex cursor-pointer items-center gap-2 rounded-2xl border p-2 text-left ${badgeId === b.id ? "border-navy bg-lavender" : "border-periwinkle bg-white"}`}
            >
              <input type="radio" name="badge_id" value={b.id} checked={badgeId === b.id} onChange={() => setBadgeId(b.id)} className="sr-only" />
              <BadgeMark icon={b.icon} size={32} />
              <span className="min-w-0 text-xs font-bold text-navy">{b.name}</span>
            </label>
          ))}
        </div>
        {badge && <p className="mt-1 text-xs text-graphite/70">{badge.description}</p>}
      </fieldset>

      <label className={LABEL}>
        Who deserves it?
        <select name="recipient_id" required defaultValue={preset?.recipientId ?? ""} className={FIELD} disabled={Boolean(preset)}>
          <option value="" disabled>
            Pick a colleague
          </option>
          {people.map((p) => (
            <option key={p.id} value={p.id}>
              {p.full_name}
              {p.designation ? ` · ${p.designation}` : ""}
            </option>
          ))}
        </select>
        {preset && <input type="hidden" name="recipient_id" value={preset.recipientId} />}
      </label>

      <label className={LABEL}>
        What did they do? Everyone will see this.
        <textarea
          name="citation"
          required
          minLength={5}
          maxLength={300}
          rows={2}
          value={citation}
          onChange={(e) => setCitation(e.target.value)}
          placeholder="e.g. Stayed late to get the client deck out on time"
          className="w-full rounded-2xl border border-periwinkle bg-white px-4 py-3 text-base text-graphite outline-none focus:border-navy"
        />
      </label>

      {state.error && (
        <p role="alert" className="rounded-2xl bg-coral/20 px-4 py-3 text-sm text-[#a3202a]">
          {state.error}
        </p>
      )}
      {state.message && <p className="rounded-2xl bg-emerald/15 px-4 py-3 text-sm text-[#02664b]">{state.message}</p>}

      <Button type="submit" disabled={pending || citation.trim().length < 5}>
        {pending ? "Sending…" : canAward ? "Give badge" : "Nominate"}
      </Button>
    </form>
  );
}

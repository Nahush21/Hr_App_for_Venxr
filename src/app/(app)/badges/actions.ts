"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { can } from "@/lib/roles";
import { requireEmployee } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";

export type GiveState = { error: string | null; message: string | null };

/** Award (managers, HR, super-admin) or nominate (everyone else). */
export async function giveBadge(_prev: GiveState, form: FormData): Promise<GiveState> {
  const me = await requireEmployee();
  const badgeId = form.get("badge_id")?.toString();
  const recipientId = form.get("recipient_id")?.toString();
  const citation = form.get("citation")?.toString().trim() ?? "";
  const nominationId = form.get("nomination_id")?.toString() || null;
  if (!badgeId || !recipientId) return { error: "Pick a badge and a person.", message: null };

  const supabase = await createClient();
  const awarder = can(me.role, "awardBadges");
  const { error } = awarder
    ? await supabase.rpc("award_badge", { p_badge_id: badgeId, p_recipient_id: recipientId, p_citation: citation, p_nomination_id: nominationId })
    : await supabase.rpc("nominate_badge", { p_badge_id: badgeId, p_recipient_id: recipientId, p_citation: citation });
  if (error) return { error: error.message, message: null };

  revalidatePath("/badges");
  revalidatePath(`/people/${recipientId}`);
  if (nominationId) redirect("/badges?given=1");
  return { error: null, message: awarder ? "Badge given. Everyone can see it in the feed." : "Nomination sent to their manager and HR." };
}

export async function declineNomination(form: FormData) {
  await requireEmployee();
  const supabase = await createClient();
  await supabase.rpc("decline_nomination", { p_id: String(form.get("id")) });
  revalidatePath("/badges");
}

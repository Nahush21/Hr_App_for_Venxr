"use server";

import { revalidatePath } from "next/cache";
import { BADGE_ICON_KEYS, type BadgeIcon } from "@/lib/badges";
import { can } from "@/lib/roles";
import { requireEmployee } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";

export type BadgeFormState = { error: string | null; message: string | null };

// RLS (admins write badges) is the real gate; these checks give clear messages.
export async function saveBadge(_prev: BadgeFormState, form: FormData): Promise<BadgeFormState> {
  const me = await requireEmployee();
  if (!can(me.role, "manageEmployees")) return { error: "Only HR or the super-admin can define badges.", message: null };

  const id = form.get("id")?.toString() || null;
  const name = form.get("name")?.toString().trim() ?? "";
  const description = form.get("description")?.toString().trim() ?? "";
  const icon = form.get("icon")?.toString() as BadgeIcon;
  if (name.length < 2 || name.length > 40) return { error: "Give the badge a name of 2–40 characters.", message: null };
  if (description.length < 1 || description.length > 200) return { error: "Say in a line what it's for (up to 200 characters).", message: null };
  if (!BADGE_ICON_KEYS.includes(icon)) return { error: "Pick an icon.", message: null };

  const supabase = await createClient();
  const { error } = id
    ? await supabase.from("badges").update({ name, description, icon }).eq("id", id)
    : await supabase.from("badges").insert({ name, description, icon });
  if (error) {
    return { error: error.code === "23505" ? `There's already a badge called "${name}".` : error.message, message: null };
  }
  revalidatePath("/admin/badges");
  revalidatePath("/badges");
  return { error: null, message: id ? "Saved." : `"${name}" is ready to give.` };
}

export async function setBadgeActive(form: FormData) {
  const me = await requireEmployee();
  if (!can(me.role, "manageEmployees")) return;
  const supabase = await createClient();
  await supabase.from("badges").update({ active: form.get("active") === "true" }).eq("id", String(form.get("id")));
  revalidatePath("/admin/badges");
  revalidatePath("/badges");
}

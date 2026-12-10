"use server";

import { revalidatePath } from "next/cache";
import { FEATURE_DEFAULTS, type Feature } from "@/lib/features";
import { parseOffice } from "@/lib/geo";
import { requireEmployee } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";

export type FormState = { ok: boolean; message: string | null; errors: string[] };

// Row-level security is the real gate (super-admin only); these checks just give
// a clear message instead of a silent no-op.
async function requireSuperAdmin() {
  const me = await requireEmployee();
  if (me.role !== "super_admin") throw new Error("Only a super-admin can change this.");
}

export async function saveOffice(_prev: FormState, form: FormData): Promise<FormState> {
  await requireSuperAdmin();
  const { office, errors } = parseOffice(Object.fromEntries(form));
  if (!office) return { ok: false, message: null, errors };

  const supabase = await createClient();
  const id = form.get("id")?.toString();
  const { error } = id
    ? await supabase.from("offices").update(office).eq("id", id)
    : await supabase.from("offices").insert(office);
  if (error) return { ok: false, message: null, errors: [error.message] };

  revalidatePath("/admin/offices");
  revalidatePath("/admin");
  revalidatePath("/attendance");
  return { ok: true, message: `${office.name} saved. Check-ins use it right away.`, errors: [] };
}

export async function deleteOffice(form: FormData) {
  await requireSuperAdmin();
  const supabase = await createClient();
  await supabase.from("offices").delete().eq("id", String(form.get("id")));
  revalidatePath("/admin/offices");
  revalidatePath("/admin");
  revalidatePath("/attendance");
}

export async function setFeatureFlag(form: FormData) {
  await requireSuperAdmin();
  const key = String(form.get("key"));
  if (!(key in FEATURE_DEFAULTS)) throw new Error(`Unknown feature ${key}`);
  const supabase = await createClient();
  await supabase
    .from("feature_flags")
    .update({ enabled: form.get("enabled") === "true" })
    .eq("key", key as Feature);
  revalidatePath("/", "layout");
}

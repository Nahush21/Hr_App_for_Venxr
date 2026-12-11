"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { parseEmployeesCsv } from "@/lib/employees-csv";
import { friendlyDbError, parseEmployeeForm } from "@/lib/employee-form";
import { istYear } from "@/lib/leave";
import { can } from "@/lib/roles";
import { requireEmployee } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";

export type FormState = { errors: string[]; message: string | null };

// RLS (admins write employees) and the database triggers (loops, HR-admin rights,
// single super-admin) are the real gates; these checks give clear messages.
// New, edited (joining date, role) or reactivated people get this year's leave balance at once.
async function refreshBalances(supabase: Awaited<ReturnType<typeof createClient>>) {
  await supabase.rpc("seed_balances", { p_year: istYear() });
}

async function requireHr() {
  const me = await requireEmployee();
  if (!can(me.role, "manageEmployees")) throw new Error("Only HR or the super-admin can manage employees.");
  return me;
}

export async function saveEmployee(_prev: FormState, form: FormData): Promise<FormState> {
  const me = await requireHr();
  const id = form.get("id")?.toString() || null;
  const { value, errors } = parseEmployeeForm(Object.fromEntries(form), me.role);
  if (!value) return { errors, message: null };
  if (id && value.manager_id === id) return { errors: ["Someone can't be their own manager."], message: null };

  const supabase = await createClient();
  const result = id
    ? await supabase.from("employees").update(value).eq("id", id).select("id").maybeSingle()
    : await supabase.from("employees").insert({ ...value, active: true }).select("id").single();
  if (result.error) return { errors: [friendlyDbError(result.error.message, result.error.code)], message: null };
  if (!result.data) return { errors: ["You can't edit this person."], message: null };
  await refreshBalances(supabase);

  revalidatePath("/admin/employees");
  revalidatePath("/org");
  redirect(`/admin/employees/${result.data.id}?saved=1`);
}

export async function setActive(form: FormData) {
  await requireHr();
  const id = String(form.get("id"));
  const active = form.get("active") === "true";
  const supabase = await createClient();
  const { error } = await supabase.from("employees").update({ active }).eq("id", id);
  if (!error && active) await refreshBalances(supabase);
  revalidatePath("/admin/employees");
  revalidatePath(`/admin/employees/${id}`);
  redirect(`/admin/employees/${id}?${error ? `error=${encodeURIComponent(friendlyDbError(error.message, error.code))}` : active ? "reactivated=1" : "deactivated=1"}`);
}

/** HR admin or super-admin: mark or unmark the founder (one at a time; the database enforces both). */
export async function setFounder(form: FormData) {
  const me = await requireEmployee();
  if (!can(me.role, "manageRoles")) throw new Error("Only HR admin or the super-admin can mark the founder.");
  const id = String(form.get("id"));
  const founder = form.get("founder") === "true";
  const supabase = await createClient();
  let { error } = founder
    ? await supabase.from("employees").update({ is_founder: false }).eq("is_founder", true).neq("id", id)
    : { error: null };
  if (!error) ({ error } = await supabase.from("employees").update({ is_founder: founder }).eq("id", id));
  revalidatePath(`/admin/employees/${id}`);
  revalidatePath(`/people/${id}`);
  redirect(`/admin/employees/${id}?${error ? `error=${encodeURIComponent(friendlyDbError(error.message, error.code))}` : founder ? "founder=1" : "unfounder=1"}`);
}

export async function importEmployees(_prev: FormState, form: FormData): Promise<FormState> {
  const me = await requireHr();
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) return { errors: ["Choose the HR sheet (.csv) first."], message: null };
  if (file.size > 1024 * 1024) return { errors: ["The file is over 1 MB. Is it the right sheet?"], message: null };

  const supabase = await createClient();
  const { data: existing } = await supabase.from("employees").select("id,email");
  const { rows, errors } = parseEmployeesCsv(await file.text(), (existing ?? []).map((e) => e.email));
  if (errors.length) return { errors: [`Nothing was imported. Fix these in the sheet:`, ...errors.slice(0, 20)], message: null };
  if (rows.some((r) => r.role === "super_admin") && me.role !== "super_admin") {
    return { errors: ["Only the super-admin can import the super-admin role. Leave the role blank for that row."], message: null };
  }
  if (!can(me.role, "manageRoles") && rows.some((r) => r.role === "admin" || r.role === "hr_exec")) {
    return { errors: ["Only HR admin or the super-admin can import HR-admin or HR exec roles. Leave the role blank for those rows."], message: null };
  }

  const { data: saved, error } = await supabase
    .from("employees")
    .upsert(
      rows.map(({ manager_email: _m, ...r }) => ({ ...r, active: true })), // eslint-disable-line @typescript-eslint/no-unused-vars
      { onConflict: "email" },
    )
    .select("id,email");
  if (error) return { errors: [friendlyDbError(error.message, error.code)], message: null };

  const idByEmail = new Map([...(existing ?? []), ...(saved ?? [])].map((e) => [e.email.toLowerCase(), e.id]));
  const failed: string[] = [];
  for (const r of rows) {
    const { error: e } = await supabase.from("employees").update({ manager_id: r.manager_email ? idByEmail.get(r.manager_email) : null }).eq("email", r.email);
    if (e) failed.push(`${r.email}: ${e.message}`);
  }
  await refreshBalances(supabase);
  revalidatePath("/admin/employees");
  revalidatePath("/org");
  return {
    errors: failed,
    message: `Imported ${rows.length} employee(s)${failed.length ? `; ${failed.length} reporting line(s) need fixing` : " with their reporting lines"}. Give new people a temporary password from their page.`,
  };
}

"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { istYear, parseQuota, parseRegularisationLimit, parseWfhLimit } from "@/lib/leave";
import { can } from "@/lib/roles";
import { requireEmployee } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";

// HR-only actions for Admin → Leave setup. The database enforces the same rule
// (RLS + seed_balances guard); this check only gives a clean redirect.

const PAGE = "/admin/leave";

function finish(kind: "ok" | "error", message: string): never {
  revalidatePath(PAGE);
  revalidatePath("/leave");
  redirect(`${PAGE}?${kind}=${encodeURIComponent(message)}`);
}

async function hrClient() {
  const me = await requireEmployee();
  if (!can(me.role, "manageLeave")) redirect("/");
  return createClient();
}

function dbMessage(error: { code?: string }) {
  switch (error.code) {
    case "23505":
      return "A leave type with that name already exists.";
    case "23514":
      return "That value isn't allowed. Check the numbers and try again.";
    case "42501":
      return "Only HR can change leave setup.";
    default:
      return "Couldn't save that. Try again.";
  }
}

export async function addLeaveType(formData: FormData) {
  const supabase = await hrClient();
  const name = String(formData.get("name") ?? "").trim();
  if (name.length < 1 || name.length > 40) finish("error", "Give the leave type a name of up to 40 characters.");
  const quota = parseQuota(String(formData.get("quota") ?? ""));
  if (!quota.ok) finish("error", quota.error);

  const { error } = await supabase.from("leave_types").insert({ name, yearly_quota: quota.value });
  if (error) finish("error", dbMessage(error));
  await supabase.rpc("seed_balances", { p_year: istYear() });
  finish("ok", `Added ${name}. Everyone now has it in their ${istYear()} balance.`);
}

export async function updateLeaveType(formData: FormData) {
  const supabase = await hrClient();
  const id = String(formData.get("id") ?? "");
  const quota = parseQuota(String(formData.get("quota") ?? ""));
  if (!quota.ok) finish("error", quota.error);
  const active = formData.get("active") === "on";

  const { data, error } = await supabase
    .from("leave_types")
    .update({ yearly_quota: quota.value, active })
    .eq("id", id)
    .select("name");
  if (error) finish("error", dbMessage(error));
  if (!data?.length) finish("error", "That leave type no longer exists.");
  await supabase.rpc("seed_balances", { p_year: istYear() });
  finish("ok", `Saved ${data[0].name}. Everyone's ${istYear()} balance is updated; days already used stay as they are.`);
}

export async function saveWfhLimit(formData: FormData) {
  const supabase = await hrClient();
  const limit = parseWfhLimit(String(formData.get("limit") ?? ""));
  if (!limit.ok) finish("error", limit.error);

  const { data, error } = await supabase
    .from("company_settings")
    .update({ wfh_days_per_month: limit.value })
    .eq("id", true)
    .select("id");
  if (error) finish("error", dbMessage(error));
  if (!data?.length) finish("error", "Couldn't save the WFH limit. Ask a super-admin to check the setup.");
  finish("ok", limit.value === null ? "WFH limit removed." : `WFH limit set to ${limit.value} days a month.`);
}

export async function saveRegularisationLimit(formData: FormData) {
  const supabase = await hrClient();
  const limit = parseRegularisationLimit(String(formData.get("limit") ?? ""));
  if (!limit.ok) finish("error", limit.error);

  const { data, error } = await supabase
    .from("company_settings")
    .update({ regularisations_per_month: limit.value })
    .eq("id", true)
    .select("id");
  if (error) finish("error", dbMessage(error));
  if (!data?.length) finish("error", "Couldn't save the regularisation limit. Ask a super-admin to check the setup.");
  revalidatePath("/attendance");
  finish(
    "ok",
    limit.value === null ? "Regularisation limit removed." : `Regularisation limit set to ${limit.value} a month per person.`,
  );
}

export async function recalculateBalances(formData: FormData) {
  const supabase = await hrClient();
  const year = Number(formData.get("year")) || istYear();

  const { data, error } = await supabase.rpc("seed_balances", { p_year: year });
  if (error) finish("error", dbMessage(error));
  const changed = Number(data ?? 0);
  finish("ok", changed === 0 ? `${year} balances were already up to date.` : `Updated ${changed} balances for ${year}.`);
}

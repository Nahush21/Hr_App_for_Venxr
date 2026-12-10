import type { FeedAward } from "./badges";
import { istDate } from "./format";
import { getPresence } from "./presence-server";
import { createClient } from "./supabase/server";
import { EMPLOYEE_COLUMNS, type Employee } from "./types";

const PERSON_COLUMNS = "id,full_name,photo_url,designation";

export type ProfileLeaveBalance = {
  id: string;
  name: string;
  entitled: number;
  used: number;
  remaining: number;
};

/** Profile, manager and direct reports for one employee (RLS limits what is visible). */
export async function getProfile(id: string) {
  const supabase = await createClient();
  const { data: person } = await supabase.from("employees").select(EMPLOYEE_COLUMNS).eq("id", id).maybeSingle<Employee>();
  if (!person) return null;

  const year = Number(istDate().slice(0, 4));
  const [manager, reports, badgesRes, balancesRes, presence] = await Promise.all([
    person.manager_id
      ? supabase.from("employees").select(PERSON_COLUMNS).eq("id", person.manager_id).maybeSingle()
      : Promise.resolve({ data: null }),
    supabase.from("employees").select(PERSON_COLUMNS).eq("manager_id", id).eq("active", true).order("full_name"),
    supabase.rpc("badges_for", { p_employee: id }),
    supabase
      .from("leave_balances")
      .select("leave_type_id,entitled,used,remaining,leave_types(name,active)")
      .eq("employee_id", id)
      .eq("year", year),
    getPresence(),
  ]);

  type BalRow = {
    leave_type_id: string;
    entitled: number;
    used: number;
    remaining: number;
    leave_types: { name: string; active: boolean } | { name: string; active: boolean }[] | null;
  };
  const leaveBalances: ProfileLeaveBalance[] = ((balancesRes.data ?? []) as BalRow[])
    .map((b) => ({ ...b, lt: Array.isArray(b.leave_types) ? b.leave_types[0] : b.leave_types }))
    .filter((b) => b.lt?.active)
    .map((b) => ({
      id: b.leave_type_id,
      name: b.lt!.name,
      entitled: Number(b.entitled),
      used: Number(b.used),
      remaining: Number(b.remaining),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));

  return {
    person,
    manager: manager.data,
    reports: reports.data ?? [],
    badges: (badgesRes.data ?? []) as FeedAward[],
    leaveBalances,
    presence,
  };
}

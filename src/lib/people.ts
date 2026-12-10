import type { FeedAward } from "./badges";
import { createClient } from "./supabase/server";
import { EMPLOYEE_COLUMNS, type Employee } from "./types";

const PERSON_COLUMNS = "id,full_name,photo_url,designation";

/** Profile, manager and direct reports for one employee (RLS limits what is visible). */
export async function getProfile(id: string) {
  const supabase = await createClient();
  const { data: person } = await supabase.from("employees").select(EMPLOYEE_COLUMNS).eq("id", id).maybeSingle<Employee>();
  if (!person) return null;

  const [manager, reports] = await Promise.all([
    person.manager_id
      ? supabase.from("employees").select(PERSON_COLUMNS).eq("id", person.manager_id).maybeSingle()
      : Promise.resolve({ data: null }),
    supabase.from("employees").select(PERSON_COLUMNS).eq("manager_id", id).eq("active", true).order("full_name"),
  ]);
  const { data: badges } = await supabase.rpc("badge_feed", { p_limit: 100 });
  return {
    person,
    manager: manager.data,
    reports: reports.data ?? [],
    badges: ((badges ?? []) as FeedAward[]).filter((b) => b.recipient_id === id),
  };
}

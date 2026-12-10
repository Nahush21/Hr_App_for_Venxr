import "server-only";
import { createClient } from "./supabase/server";

/** Active people who can be picked as a manager, and the departments in use. */
export async function getFormOptions() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("employees")
    .select("id,full_name,designation,department,role")
    .eq("active", true)
    .neq("role", "super_admin")
    .order("full_name");
  const people = data ?? [];
  const departments = [...new Set(people.map((p) => p.department).filter((d): d is string => Boolean(d)))].sort();
  return { managers: people, departments };
}

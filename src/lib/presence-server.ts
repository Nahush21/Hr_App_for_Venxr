import "server-only";
import { cache } from "react";
import { toPresenceMap, type PresenceMap } from "./presence";
import { createClient } from "./supabase/server";

/** Everyone's status today (one database call per request, however many places show dots). */
export const getPresence = cache(async (): Promise<PresenceMap> => {
  const supabase = await createClient();
  const { data } = await supabase.rpc("presence_today");
  return toPresenceMap(data as { employee_id: string; status: string }[] | null);
});

export type PresencePerson = { id: string; full_name: string; photo_url: string | null; manager_id: string | null };

/** Everyone in the directory (no super-admin account), for Company today. */
export const getPresencePeople = cache(async (): Promise<PresencePerson[]> => {
  const supabase = await createClient();
  const { data } = await supabase
    .from("employees")
    .select("id,full_name,photo_url,manager_id")
    .eq("active", true)
    .neq("role", "super_admin")
    .order("full_name");
  return data ?? [];
});

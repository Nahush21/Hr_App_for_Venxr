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

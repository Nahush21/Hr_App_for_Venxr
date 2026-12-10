import "server-only";
import { createClient } from "@/lib/supabase/server";

/** Unread notifications for the signed-in person (RLS limits the rows to their own). */
export async function unreadCount(): Promise<number> {
  const supabase = await createClient();
  const { count } = await supabase.from("notifications").select("id", { count: "exact", head: true }).is("read_at", null);
  return count ?? 0;
}

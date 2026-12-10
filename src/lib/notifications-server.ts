import "server-only";
import { createClient } from "@/lib/supabase/server";

/** Sync idempotent daily/cycle reminders cleanly (birthdays today, 25th–5th payroll unlock, missed punches). */
export async function syncMyNotifications() {
  const supabase = await createClient();
  try {
    await supabase.rpc("sync_my_notifications");
  } catch {
    // Non-blocking if running before migration.
  }
}

/** Unread notifications for the signed-in person (RLS limits the rows to their own). */
export async function unreadCount(): Promise<number> {
  const supabase = await createClient();
  try {
    await supabase.rpc("sync_my_notifications");
  } catch {
    // Non-blocking fallback.
  }
  const { count } = await supabase.from("notifications").select("id", { count: "exact", head: true }).is("read_at", null);
  return count ?? 0;
}

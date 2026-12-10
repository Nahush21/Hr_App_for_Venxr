import { PageHeader } from "@/components/ui";
import { syncMyNotifications } from "@/lib/notifications-server";
import { requireEmployee } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { NotificationsList, type NotificationRow } from "./notifications-list";

export const dynamic = "force-dynamic";

export default async function NotificationsPage() {
  const [me] = await Promise.all([requireEmployee(), syncMyNotifications()]);
  const supabase = await createClient();
  const { data } = await supabase.rpc("my_notifications", { p_limit: 50 });
  const rows = (data ?? []) as NotificationRow[];
  if (rows.some((r) => !r.read_at)) await supabase.rpc("mark_notifications_read", { p_ids: null });

  return (
    <div className="flex flex-col gap-5 animate-fade-up">
      <PageHeader
        eyebrow="Activity"
        title="Notifications"
        subtitle="Birthdays, cross-questions on leave requests, payroll windows, missed punches, expenses, and approvals."
      />
      <NotificationsList rows={rows} viewerId={me.id} />
    </div>
  );
}

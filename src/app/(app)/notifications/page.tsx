import { PushToggle } from "@/components/push-setup";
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
  // Pop-up key: Vercel environment variable, or the one stored in the database (decision-log #32).
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || ((await supabase.rpc("push_public_key")).data as string | null) || "";

  return (
    <div className="flex flex-col gap-5 animate-fade-up">
      <PageHeader
        eyebrow="Activity"
        title="Notifications"
        subtitle="Only yours: approvals, questions on requests, appraisals, 1:1s, team birthdays, payroll, missed punches and expenses."
      />
      <PushToggle publicKey={publicKey} />
      <NotificationsList rows={rows} viewerId={me.id} />
    </div>
  );
}

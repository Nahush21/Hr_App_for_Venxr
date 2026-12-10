import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Card, PageHeader } from "@/components/ui";
import { formatDate, formatTime } from "@/lib/format";
import { notificationText, type Half, type RequestKind } from "@/lib/requests";
import { requireEmployee } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";

type Row = {
  id: string;
  kind: string;
  read_at: string | null;
  created_at: string;
  request_id: string | null;
  actor_name: string | null;
  request_kind: RequestKind | null;
  leave_type: string | null;
  start_date: string | null;
  end_date: string | null;
  half: Half;
  expense_id: string | null;
  expense_amount: number | null;
  badge_award_id: string | null;
  badge_name: string | null;
};

export const dynamic = "force-dynamic";

export default async function NotificationsPage() {
  await requireEmployee();
  const supabase = await createClient();
  const { data } = await supabase.rpc("my_notifications", { p_limit: 50 });
  const rows = (data ?? []) as Row[];
  // Opening the list marks everything as read (the bell count clears on the next page).
  if (rows.some((r) => !r.read_at)) await supabase.rpc("mark_notifications_read", { p_ids: null });

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Notifications" />
      <Card>
        {rows.length === 0 ? (
          <p className="py-6 text-center text-sm text-graphite/70">No notifications yet.</p>
        ) : (
          <ul className="divide-y divide-lavender">
            {rows.map((n) => (
              <li key={n.id}>
                <Link href={n.badge_award_id ? "/badges" : n.expense_id ? `/expenses/${n.expense_id}` : n.request_id ? `/requests/${n.request_id}` : "#"} className="flex items-center gap-3 py-3">
                  <span className={`size-2 shrink-0 rounded-full ${n.read_at ? "bg-transparent" : "bg-navy"}`} aria-label={n.read_at ? undefined : "Unread"} />
                  <span className="min-w-0 flex-1">
                    <span className={`block text-sm ${n.read_at ? "text-graphite" : "font-medium text-navy"}`}>{notificationText(n)}</span>
                    <span className="block text-xs text-graphite/60">
                      {formatDate(n.created_at, { day: "numeric", month: "short" })}, {formatTime(n.created_at)}
                    </span>
                  </span>
                  <ChevronRight className="size-4 text-navy" strokeWidth={2} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

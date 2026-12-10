import Link from "next/link";
import { Bell, ChevronRight } from "lucide-react";
import { Card, EmptyState, PageHeader } from "@/components/ui";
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
  if (rows.some((r) => !r.read_at)) await supabase.rpc("mark_notifications_read", { p_ids: null });

  return (
    <div className="flex flex-col gap-5 animate-fade-up">
      <PageHeader eyebrow="Activity" title="Notifications" subtitle="Updates on your requests, expenses, badges, and approvals." />
      <Card>
        {rows.length === 0 ? (
          <EmptyState icon={Bell} title="No notifications yet" subtitle="Updates on leave, WFH, expenses, and attendance requests will show here." />
        ) : (
          <ul className="divide-y divide-lavender/75">
            {rows.map((n) => (
              <li key={n.id}>
                <Link
                  href={n.badge_award_id ? "/badges" : n.expense_id ? `/expenses/${n.expense_id}` : n.request_id ? `/requests/${n.request_id}` : "#"}
                  className="group -mx-2 flex items-center gap-3.5 rounded-2xl px-2 py-3.5 transition-colors hover:bg-arctic"
                >
                  <span
                    className={`size-2 shrink-0 rounded-full ${n.read_at ? "bg-lavender" : "bg-navy ring-4 ring-lavender/70"}`}
                    aria-label={n.read_at ? undefined : "Unread"}
                  />
                  <span className="min-w-0 flex-1">
                    <span className={`block text-sm ${n.read_at ? "text-graphite/85" : "font-semibold text-navy"}`}>
                      {notificationText(n)}
                    </span>
                    <span className="mt-0.5 block text-xs text-graphite/55">
                      {formatDate(n.created_at, { day: "numeric", month: "short" })}, {formatTime(n.created_at)}
                    </span>
                  </span>
                  <ChevronRight className="size-4 shrink-0 text-navy/35 transition-transform group-hover:translate-x-0.5 group-hover:text-navy" strokeWidth={2} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

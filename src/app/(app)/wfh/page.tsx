import { redirect } from "next/navigation";
import { Laptop } from "lucide-react";
import { RequestList } from "@/components/request-list";
import { RequestsTabs } from "@/components/requests-tabs";
import { SectionHero } from "@/components/section-hero";
import { Card, EmptyState } from "@/components/ui";
import { isVisible } from "@/lib/features";
import { istDate } from "@/lib/format";
import { requireFeature } from "@/lib/guards";
import { getHolidays } from "@/lib/holidays-server";
import { formatDays } from "@/lib/leave";
import { unreadCount } from "@/lib/notifications-server";
import { monthName } from "@/lib/requests";
import { getMyRequests } from "@/lib/requests-server";
import { badgeAction, can } from "@/lib/roles";
import { createClient } from "@/lib/supabase/server";
import { RequestWfhForm } from "./request-wfh-form";

export default async function WfhPage() {
  const { me, flags } = await requireFeature("wfh");
  if (me.role === "super_admin") redirect("/approvals");
  const today = istDate();
  const [wfh, requests, unread, holidays] = await Promise.all([
    getWfhUsage(me.id),
    getMyRequests(me.id, "wfh"),
    unreadCount(),
    getHolidays(today.slice(0, 7) + "-01", `${Number(today.slice(0, 4)) + 1}-12-31`),
  ]);
  const thisMonth = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit" }).format(new Date());
  const used = wfh.used[thisMonth] ?? 0;
  const pct = wfh.limit ? Math.min(100, Math.round((used / wfh.limit) * 100)) : 0;
  const requestsOn = isVisible(flags, "leave", me.role) || isVisible(flags, "wfh", me.role);
  const extras = {
    team: can(me.role, "viewTeam"),
    approvals: requestsOn && can(me.role, "approveRequests"),
    admin: can(me.role, "manageEmployees"),
    badges: isVisible(flags, "badges", me.role) && badgeAction(me.role),
  };

  return (
    <div className="flex flex-col gap-5 animate-fade-up">
      <SectionHero
        eyebrow="Remote work"
        title="New request"
        subtitle="Approved WFH days let you check in from anywhere."
        user={{ name: me.full_name, photoUrl: me.photo_url }}
        unread={unread}
        extras={extras}
      />
      <RequestsTabs current="wfh" flags={flags} role={me.role} />

      <div className="flex flex-col gap-5 lg:grid lg:grid-cols-12 lg:items-start lg:gap-6">
        <div className="lg:col-span-7">
          <Card className="p-5 sm:p-6">
            <RequestWfhForm limit={wfh.limit} used={wfh.used} holidays={holidays.map((h) => h.day)} />
          </Card>
        </div>

        <div className="flex flex-col gap-5 lg:col-span-5">
          <Card>
            <div className="flex items-baseline justify-between gap-4">
              <h2 className="text-base font-bold">{monthName(thisMonth)} quota</h2>
              <span className="font-heading text-xl font-bold text-navy tabular-nums">
                {formatDays(used)}
                {wfh.limit !== null && <span className="text-sm font-medium text-graphite/55"> / {wfh.limit}</span>}
              </span>
            </div>
            {wfh.limit !== null && (
              <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-lavender">
                <div className="h-full rounded-full bg-lilac transition-all" style={{ width: `${pct}%` }} />
              </div>
            )}
            <p className="mt-2.5 text-xs text-graphite/60">
              {wfh.limit === null ? "No monthly WFH limit is set." : `Limit: ${wfh.limit} WFH days a month, counting pending requests.`}
            </p>
          </Card>

          <Card>
            <h2 className="mb-2 text-base font-bold">My WFH requests</h2>
            {requests.length === 0 ? (
              <EmptyState icon={Laptop} title="No WFH requests" subtitle="Your remote work requests will appear here." />
            ) : (
              <RequestList requests={requests} />
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}

/** The monthly WFH limit and this person's pending + approved WFH days per month, from this month on. */
async function getWfhUsage(employeeId: string): Promise<{ limit: number | null; used: Record<string, number> }> {
  const supabase = await createClient();
  const monthStart = `${new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit" }).format(new Date())}-01`;
  const [settings, days] = await Promise.all([
    supabase.from("company_settings").select("wfh_days_per_month").maybeSingle(),
    supabase
      .from("request_days")
      .select("day,portion,requests!inner(kind,status,requester_id)")
      .eq("requests.requester_id", employeeId)
      .eq("requests.kind", "wfh")
      .in("requests.status", ["pending", "approved"])
      .gte("day", monthStart)
      .returns<{ day: string; portion: number }[]>(),
  ]);
  const used: Record<string, number> = {};
  for (const d of days.data ?? []) used[d.day.slice(0, 7)] = (used[d.day.slice(0, 7)] ?? 0) + Number(d.portion);
  return { limit: settings.data?.wfh_days_per_month ?? null, used };
}

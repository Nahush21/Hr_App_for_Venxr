import { RequestList } from "@/components/request-list";
import { RequestsTabs } from "@/components/requests-tabs";
import { Card, PageHeader } from "@/components/ui";
import { requireFeature } from "@/lib/guards";
import { formatDays } from "@/lib/leave";
import { monthName } from "@/lib/requests";
import { getMyRequests } from "@/lib/requests-server";
import { createClient } from "@/lib/supabase/server";
import { RequestWfhForm } from "./request-wfh-form";

export default async function WfhPage() {
  const { me, flags } = await requireFeature("wfh");
  const [wfh, requests] = await Promise.all([getWfhUsage(me.id), getMyRequests(me.id, "wfh")]);
  const thisMonth = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit" }).format(new Date());
  const used = wfh.used[thisMonth] ?? 0;

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Requests" subtitle="Leave, work from home and expenses" />
      <RequestsTabs current="wfh" flags={flags} role={me.role} />
      <p className="-mt-2 text-sm text-graphite/70">Approved WFH days let you check in from anywhere.</p>

      <Card>
        <h2 className="font-bold">{monthName(thisMonth)}</h2>
        <p className="mt-1 flex items-baseline justify-between gap-4">
          <span className="text-sm text-graphite/70">Requested or approved</span>
          <span className="font-heading text-lg font-bold text-navy">
            {formatDays(used)}
            {wfh.limit !== null && <span className="text-sm font-medium text-graphite/60"> of {wfh.limit}</span>}
          </span>
        </p>
        <p className="mt-1 text-xs text-graphite/60">
          {wfh.limit === null ? "No monthly WFH limit is set." : `Limit: ${wfh.limit} WFH days a month, counting pending requests.`}
        </p>
      </Card>

      <Card>
        <h2 className="mb-3 font-bold">Request WFH</h2>
        <RequestWfhForm limit={wfh.limit} used={wfh.used} />
      </Card>

      <Card>
        <h2 className="mb-1 font-bold">My WFH requests</h2>
        {requests.length === 0 ? <p className="py-4 text-sm text-graphite/70">Nothing yet.</p> : <RequestList requests={requests} />}
      </Card>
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

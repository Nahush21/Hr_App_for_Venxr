import { House } from "lucide-react";
import { RequestList } from "@/components/request-list";
import { Card, ComingSoon, PageHeader } from "@/components/ui";
import { isVisible } from "@/lib/features";
import { requireFeature } from "@/lib/guards";
import { getMyRequests } from "@/lib/requests-server";
import { formatDays, istYear } from "@/lib/leave";
import { createClient } from "@/lib/supabase/server";
import { ApplyLeaveForm, type LeaveOption } from "./apply-leave-form";

type BalanceRow = {
  leave_type_id: string;
  entitled: number;
  used: number;
  remaining: number;
  leave_types: { name: string; active: boolean } | { name: string; active: boolean }[] | null;
};

export default async function RequestsPage() {
  const { me, flags } = await requireFeature("leave", "wfh");
  const year = istYear();
  const supabase = await createClient();
  const [{ data, error }, requests] = await Promise.all([
    supabase
      .from("leave_balances")
      .select("leave_type_id,entitled,used,remaining,leave_types(name,active)")
      .eq("employee_id", me.id)
      .eq("year", year)
      .returns<BalanceRow[]>(),
    getMyRequests(me.id),
  ]);

  const balances = (data ?? [])
    .map((b) => ({ ...b, type: Array.isArray(b.leave_types) ? b.leave_types[0] : b.leave_types }))
    .filter((b) => b.type?.active)
    .sort((a, b) => a.type!.name.localeCompare(b.type!.name));

  // Pending leave reserves days, as the server does when you submit.
  const pendingByType = new Map<string, number>();
  for (const r of requests) {
    if (r.kind === "leave" && r.status === "pending" && r.start_date.startsWith(String(year))) {
      const key = balances.find((b) => b.type?.name === r.leave_type?.name)?.leave_type_id;
      if (key) pendingByType.set(key, (pendingByType.get(key) ?? 0) + Number(r.days));
    }
  }
  const options: LeaveOption[] = balances.map((b) => ({
    id: b.leave_type_id,
    name: b.type!.name,
    remaining: Number(b.remaining),
    pending: pendingByType.get(b.leave_type_id) ?? 0,
  }));

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Requests" subtitle="Leave and work-from-home" />

      <Card>
        <h2 className="font-bold">My leave balance · {year}</h2>
        {error || balances.length === 0 ? (
          <p className="py-4 text-sm text-graphite/70">HR hasn&apos;t set up your leave balance for {year} yet.</p>
        ) : (
          <ul className="mt-2 divide-y divide-lavender">
            {balances.map((b) => (
              <li key={b.type!.name} className="flex items-baseline justify-between gap-4 py-3">
                <span className="font-medium text-graphite">{b.type!.name}</span>
                <span className="text-right">
                  <span className="font-heading text-lg font-bold text-navy">{formatDays(Number(b.remaining))}</span>
                  <span className="block text-xs text-graphite/60">
                    left of {Number(b.entitled)} · {Number(b.used)} used
                  </span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {isVisible(flags, "leave", me.role) && (
        <Card>
          <h2 className="mb-3 font-bold">Apply for leave</h2>
          <ApplyLeaveForm options={options} />
        </Card>
      )}

      <Card>
        <h2 className="mb-1 font-bold">My requests</h2>
        {requests.length === 0 ? <p className="py-4 text-sm text-graphite/70">Nothing yet.</p> : <RequestList requests={requests} />}
      </Card>

      <ComingSoon icon={House} title="Work from home" slice="S5">
        Request WFH days. Approved days let you check in from anywhere.
      </ComingSoon>
    </div>
  );
}

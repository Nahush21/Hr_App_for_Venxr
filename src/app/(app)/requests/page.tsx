import { CalendarDays, House } from "lucide-react";
import { Card, ComingSoon, PageHeader } from "@/components/ui";
import { requireFeature } from "@/lib/guards";
import { formatDays, istYear } from "@/lib/leave";
import { createClient } from "@/lib/supabase/server";

type BalanceRow = {
  entitled: number;
  used: number;
  remaining: number;
  leave_types: { name: string; active: boolean } | { name: string; active: boolean }[] | null;
};

export default async function RequestsPage() {
  const { me } = await requireFeature("leave", "wfh");
  const year = istYear();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("leave_balances")
    .select("entitled,used,remaining,leave_types(name,active)")
    .eq("employee_id", me.id)
    .eq("year", year)
    .returns<BalanceRow[]>();

  const balances = (data ?? [])
    .map((b) => ({ ...b, type: Array.isArray(b.leave_types) ? b.leave_types[0] : b.leave_types }))
    .filter((b) => b.type?.active)
    .sort((a, b) => a.type!.name.localeCompare(b.type!.name));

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

      <ComingSoon icon={CalendarDays} title="Apply for leave" slice="S4">
        Apply for full or half days, see the day count before you submit, and get your manager&apos;s decision in the app.
      </ComingSoon>
      <ComingSoon icon={House} title="Work from home" slice="S5">
        Request WFH days. Approved days let you check in from anywhere.
      </ComingSoon>
    </div>
  );
}

import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronLeft, RefreshCw } from "lucide-react";
import { Button, Card, Chip, PageHeader } from "@/components/ui";
import { formatDays, istYear, MAX_QUOTA } from "@/lib/leave";
import { can } from "@/lib/roles";
import { requireEmployee } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { addLeaveType, recalculateBalances, saveWfhLimit, updateLeaveType } from "./actions";

const INPUT =
  "h-12 rounded-2xl border border-periwinkle bg-white px-4 text-base text-graphite outline-none focus:border-navy";

type LeaveType = { id: string; name: string; yearly_quota: number; active: boolean };

export default async function LeaveSetupPage({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const me = await requireEmployee();
  if (!can(me.role, "manageLeave")) redirect("/");
  const { ok, error } = await searchParams;

  const supabase = await createClient();
  const year = istYear();
  const [types, settings, balances] = await Promise.all([
    supabase.from("leave_types").select("id,name,yearly_quota,active").order("name").returns<LeaveType[]>(),
    supabase.from("company_settings").select("wfh_days_per_month").maybeSingle<{ wfh_days_per_month: number | null }>(),
    supabase.from("leave_balances").select("id", { count: "exact", head: true }).eq("year", year),
  ]);

  const header = (
    <>
      <Link href="/admin" className="mb-2 inline-flex items-center gap-1 text-sm text-navy">
        <ChevronLeft className="size-4" strokeWidth={2} /> Admin
      </Link>
      <PageHeader title="Leave setup" subtitle="Leave types, yearly balances and the WFH limit" />
    </>
  );

  if (types.error || settings.error) {
    return (
      <div className="flex flex-col gap-4">
        {header}
        <Card>
          <h2 className="font-bold">Leave tables aren&apos;t set up yet</h2>
          <p className="mt-2 text-sm text-graphite/80">
            Apply the database migration <code>0005_leave_setup.sql</code> (run <code>npm run db:migrate</code>), then reload this page.
          </p>
        </Card>
      </div>
    );
  }

  const leaveTypes = types.data ?? [];
  const wfhLimit = settings.data?.wfh_days_per_month ?? null;

  return (
    <div className="flex flex-col gap-4">
      {header}

      {ok && <p role="status" className="rounded-2xl bg-emerald/15 px-4 py-3 text-sm text-[#02664b]">{ok}</p>}
      {error && <p role="alert" className="rounded-2xl bg-coral/20 px-4 py-3 text-sm text-[#a3202a]">{error}</p>}

      <Card>
        <h2 className="font-bold">Leave types</h2>
        <p className="mt-1 text-sm text-graphite/70">Days each person gets per calendar year. New joiners get a share based on their joining date.</p>

        {leaveTypes.length === 0 ? (
          <p className="py-6 text-center text-sm text-graphite/70">No leave types yet. Add Casual, Sick or Earned below.</p>
        ) : (
          <ul className="mt-2 divide-y divide-lavender">
            {leaveTypes.map((t) => (
              <li key={t.id} className="py-3">
                <form action={updateLeaveType} className="flex flex-wrap items-center gap-3">
                  <input type="hidden" name="id" value={t.id} />
                  <span className="min-w-24 flex-1 font-medium text-graphite">
                    {t.name} {!t.active && <Chip tone="warning">Off</Chip>}
                  </span>
                  <label className="flex items-center gap-2 text-sm text-graphite/70">
                    <input
                      name="quota"
                      inputMode="decimal"
                      defaultValue={Number(t.yearly_quota)}
                      aria-label={`${t.name} days per year`}
                      className={`${INPUT} w-20 text-center`}
                    />
                    days
                  </label>
                  <label className="flex items-center gap-2 text-sm text-graphite/70">
                    <input type="checkbox" name="active" defaultChecked={t.active} className="size-5 accent-navy" />
                    In use
                  </label>
                  <Button variant="secondary" className="min-h-10 px-4">Save</Button>
                </form>
              </li>
            ))}
          </ul>
        )}

        <form action={addLeaveType} className="mt-4 flex flex-wrap items-end gap-3 border-t border-lavender pt-4">
          <label className="flex min-w-40 flex-1 flex-col gap-2 text-sm font-medium text-navy">
            New leave type
            <input name="name" required maxLength={40} placeholder="e.g. Casual" className={INPUT} />
          </label>
          <label className="flex w-28 flex-col gap-2 text-sm font-medium text-navy">
            Days / year
            <input name="quota" required inputMode="decimal" placeholder="12" aria-describedby="quota-hint" className={INPUT} />
          </label>
          <Button>Add</Button>
          <p id="quota-hint" className="w-full text-xs text-graphite/60">Whole or half days, 0–{MAX_QUOTA}.</p>
        </form>
      </Card>

      <Card>
        <h2 className="font-bold">Balances for {year}</h2>
        <p className="mt-1 text-sm text-graphite/70">
          {balances.count ?? 0} balances exist. Recalculate after adding a type, changing a quota or importing new employees. It gives every
          active employee their {year} days (prorated by joining date) and never changes days already used.
        </p>
        <form action={recalculateBalances} className="mt-4">
          <input type="hidden" name="year" value={year} />
          <Button className="w-full" disabled={leaveTypes.every((t) => !t.active)}>
            <RefreshCw className="size-5" strokeWidth={2} /> Recalculate {year} balances
          </Button>
        </form>
      </Card>

      <Card>
        <h2 className="font-bold">Work from home</h2>
        <p className="mt-1 text-sm text-graphite/70">
          {wfhLimit === null ? "No monthly limit." : `Up to ${formatDays(wfhLimit)} a month per person.`} Pending and approved WFH both count toward it.
        </p>
        <form action={saveWfhLimit} className="mt-4 flex flex-wrap items-end gap-3">
          <label className="flex flex-1 flex-col gap-2 text-sm font-medium text-navy">
            WFH days per month
            <input name="limit" inputMode="numeric" defaultValue={wfhLimit ?? ""} placeholder="Blank = no limit" className={INPUT} />
          </label>
          <Button variant="secondary">Save</Button>
        </form>
      </Card>
    </div>
  );
}

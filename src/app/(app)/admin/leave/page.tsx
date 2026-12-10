import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronLeft, RefreshCw } from "lucide-react";
import { Button, Card, Chip, PageHeader } from "@/components/ui";
import { describeAccrual, formatDays, istYear } from "@/lib/leave";
import { can } from "@/lib/roles";
import { requireEmployee } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { addLeaveType, recalculateBalances, removeLeaveType, saveRegularisationLimit, saveWfhLimit, updateLeaveType } from "./actions";
import { AddLeaveTypeForm, RemoveLeaveTypeButton } from "./leave-type-forms";

const INPUT =
  "h-11 rounded-2xl border border-periwinkle/80 bg-arctic/70 px-3.5 text-sm text-graphite outline-none transition-all focus:border-navy focus:bg-white focus:ring-4 focus:ring-lavender/70";

type LeaveType = { id: string; name: string; yearly_quota: number; active: boolean; accrual_days: number | null; accrual_worked_days: number | null };

export default async function LeaveSetupPage({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const me = await requireEmployee();
  if (!can(me.role, "manageLeave")) redirect("/");
  const { ok, error } = await searchParams;

  const supabase = await createClient();
  const year = istYear();
  const [types, settings, balances] = await Promise.all([
    supabase
      .from("leave_types")
      .select("id,name,yearly_quota,active,accrual_days,accrual_worked_days")
      .is("archived_at", null)
      .order("name")
      .returns<LeaveType[]>(),
    supabase
      .from("company_settings")
      .select("wfh_days_per_month,regularisations_per_month")
      .maybeSingle<{ wfh_days_per_month: number | null; regularisations_per_month: number | null }>(),
    supabase.from("leave_balances").select("id", { count: "exact", head: true }).eq("year", year),
  ]);

  const header = (
    <div className="flex flex-col gap-3">
      <Link
        href="/admin"
        className="inline-flex w-fit items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-bold text-navy ring-1 ring-lavender transition-colors hover:bg-lavender/50"
      >
        <ChevronLeft className="size-3.5" strokeWidth={2.2} /> Admin
      </Link>
      <PageHeader
        eyebrow="Policy Setup"
        title="Leave & WFH setup"
        subtitle="Configure leave types, yearly quotas, and monthly WFH and regularisation limits."
      />
    </div>
  );

  if (types.error || settings.error) {
    return (
      <div className="flex flex-col gap-5 animate-fade-up">
        {header}
        <Card>
          <h2 className="font-bold">Leave tables aren&apos;t set up yet</h2>
          <p className="mt-2 text-sm text-graphite/75">
            Apply the database migration <code>0005_leave_setup.sql</code> (run <code>npm run db:migrate</code>), then reload this page.
          </p>
        </Card>
      </div>
    );
  }

  const leaveTypes = types.data ?? [];
  const wfhLimit = settings.data?.wfh_days_per_month ?? null;
  const regLimit = settings.data?.regularisations_per_month ?? null;

  return (
    <div className="flex flex-col gap-5 animate-fade-up">
      {header}

      {ok && <p role="status" className="rounded-2xl bg-emerald/15 px-4 py-3 text-xs font-semibold text-[#02664b]">{ok}</p>}
      {error && <p role="alert" className="rounded-2xl bg-coral/20 px-4 py-3 text-xs font-semibold text-[#a3202a]">{error}</p>}

      <div className="flex flex-col gap-5 lg:grid lg:grid-cols-12 lg:items-start lg:gap-6">
        <Card className="lg:col-span-7">
          <h2 className="text-base font-bold">Leave types</h2>
          <p className="mt-1 text-xs leading-relaxed text-graphite/65">
            Fixed types give everyone the same days a year (new joiners get a prorated share). Earned types grow with days worked, up to a yearly
            maximum. Removing a type stops new requests; past requests keep their history.
          </p>

          {leaveTypes.length === 0 ? (
            <p className="py-6 text-center text-sm text-graphite/65">No leave types yet. Add Casual, Sick or Earned below.</p>
          ) : (
            <ul className="mt-3 divide-y divide-lavender/75">
              {leaveTypes.map((t) => (
                <li key={t.id} className="flex items-start gap-2 py-3">
                  <form action={updateLeaveType} className="flex flex-1 flex-wrap items-center gap-3">
                    <input type="hidden" name="id" value={t.id} />
                    <span className="min-w-24 flex-1 text-sm font-semibold text-navy">
                      {t.name} {!t.active && <Chip tone="warning">Off</Chip>}
                      {t.accrual_worked_days !== null && t.accrual_days !== null && (
                        <span className="block text-[11px] font-medium text-graphite/60">
                          Earned · {describeAccrual(Number(t.accrual_days), t.accrual_worked_days)}
                        </span>
                      )}
                    </span>
                    {t.accrual_worked_days !== null && (
                      <span className="flex items-center gap-1.5 text-xs text-graphite/65">
                        Earn
                        <input
                          name="earn"
                          inputMode="decimal"
                          defaultValue={Number(t.accrual_days)}
                          aria-label={`${t.name} days earned`}
                          className={`${INPUT} w-14 px-2 text-center`}
                        />
                        per
                        <input
                          name="per"
                          inputMode="numeric"
                          defaultValue={t.accrual_worked_days}
                          aria-label={`${t.name} days worked per block`}
                          className={`${INPUT} w-16 px-2 text-center`}
                        />
                        worked
                      </span>
                    )}
                    <label className="flex items-center gap-1.5 text-xs text-graphite/65">
                      {t.accrual_worked_days !== null && "max"}
                      <input
                        name="quota"
                        inputMode="decimal"
                        defaultValue={Number(t.yearly_quota)}
                        aria-label={t.accrual_worked_days !== null ? `${t.name} most days per year` : `${t.name} days per year`}
                        className={`${INPUT} w-20 text-center`}
                      />
                      {t.accrual_worked_days !== null ? "/ yr" : "days"}
                    </label>
                    <label className="flex items-center gap-1.5 text-xs font-medium text-graphite/70">
                      <input type="checkbox" name="active" defaultChecked={t.active} className="size-4 accent-navy" />
                      Active
                    </label>
                    <Button variant="secondary" className="min-h-9 px-4 text-xs">
                      Save
                    </Button>
                  </form>
                  <RemoveLeaveTypeButton action={removeLeaveType} id={t.id} name={t.name} />
                </li>
              ))}
            </ul>
          )}

          <AddLeaveTypeForm action={addLeaveType} />
        </Card>

        <div className="flex flex-col gap-5 lg:col-span-5">
          <Card>
            <h2 className="text-base font-bold">Balances for {year}</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-graphite/65">
              {balances.count ?? 0} balances exist. Everyone except the super-admin account gets them automatically, and they update when you add or change a
              leave type or an employee. Use this only if something looks out of date. Days already used are never altered.
            </p>
            <form action={recalculateBalances} className="mt-4">
              <input type="hidden" name="year" value={year} />
              <Button className="w-full" disabled={leaveTypes.every((t) => !t.active)}>
                <RefreshCw className="size-4" strokeWidth={2} /> Recalculate {year} balances
              </Button>
            </form>
          </Card>

          <Card>
            <h2 className="text-base font-bold">Work from home limit</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-graphite/65">
              {wfhLimit === null ? "No monthly limit." : `Up to ${formatDays(wfhLimit)} a month per person.`} Pending and approved WFH both count toward it.
            </p>
            <form action={saveWfhLimit} className="mt-4 flex flex-wrap items-end gap-2.5">
              <label className="flex flex-1 flex-col gap-1.5 text-xs font-semibold uppercase tracking-wider text-navy/70">
                WFH days / month
                <input name="limit" inputMode="numeric" defaultValue={wfhLimit ?? ""} placeholder="Blank = no limit" className={INPUT} />
              </label>
              <Button variant="secondary" className="min-h-11">Save</Button>
            </form>
          </Card>

          <Card>
            <h2 className="text-base font-bold">Regularisation limit</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-graphite/65">
              {regLimit === null ? "No monthly limit." : `Up to ${regLimit} ${regLimit === 1 ? "request" : "requests"} a month per person.`}{" "}
              Pending and approved requests count, by the month of the day being fixed. Your own corrections from Team → Attendance don&apos;t count.
            </p>
            <form action={saveRegularisationLimit} className="mt-4 flex flex-wrap items-end gap-2.5">
              <label className="flex flex-1 flex-col gap-1.5 text-xs font-semibold uppercase tracking-wider text-navy/70">
                Requests / month
                <input name="limit" inputMode="numeric" defaultValue={regLimit ?? ""} placeholder="Blank = no limit" className={INPUT} />
              </label>
              <Button variant="secondary" className="min-h-11">Save</Button>
            </form>
          </Card>
        </div>
      </div>
    </div>
  );
}

"use client";

import { useActionState, useState } from "react";
import { Calendar, FileText, Lock, Pencil, Plus, Printer, Wallet } from "lucide-react";
import { recordPayslip, saveEmployeeSalary, type SalaryActionState } from "@/app/(app)/people/[id]/actions";
import { Button, Card, Chip } from "@/components/ui";
import { formatInr } from "@/lib/expenses";
import { formatPayMonth, grossMonthlySalary, netMonthlySalary, type EmployeeSalary, type Payslip } from "@/lib/salary";

const INITIAL: SalaryActionState = { ok: false, error: null };

export function SalaryCard({
  employeeId,
  employeeName,
  employeeTitle,
  salary,
  payslips,
  isSelf,
  isAdmin,
  windowOpen,
  istDay,
  defaultMonth,
}: {
  employeeId: string;
  employeeName: string;
  employeeTitle: string | null;
  salary: EmployeeSalary | null;
  payslips: Payslip[];
  isSelf: boolean;
  isAdmin: boolean;
  windowOpen: boolean;
  istDay: number;
  defaultMonth: string;
}) {
  const canView = isAdmin || (isSelf && windowOpen);
  const [showSalaryForm, setShowSalaryForm] = useState(false);
  const [showPayslipForm, setShowPayslipForm] = useState(false);
  const [selectedSlipId, setSelectedSlipId] = useState<string | null>(null);

  const [salaryState, salaryAction, salaryPending] = useActionState(saveEmployeeSalary, INITIAL);
  const [payslipState, payslipAction, payslipPending] = useActionState(recordPayslip, INITIAL);

  // Regular employees/managers never see someone else's compensation section.
  if (!isSelf && !isAdmin) return null;

  if (!canView) {
    return (
      <Card className="flex flex-col gap-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-lavender text-navy">
              <Lock className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-base font-bold text-navy">Salary &amp; payslips</h2>
              <p className="text-xs text-graphite/60">Available between the 25th and 5th of each month</p>
            </div>
          </div>
          <Chip tone="neutral">Opens 25th – 5th</Chip>
        </div>
        <div className="rounded-2xl bg-arctic px-4 py-3 text-xs leading-relaxed text-graphite/70 ring-1 ring-lavender/80">
          Your monthly salary breakdown and payslips unlock automatically on the <strong className="font-semibold text-navy">25th through the 5th</strong> (IST). Today is day <strong className="font-semibold text-navy">{istDay}</strong>.
        </div>
      </Card>
    );
  }

  const netPay = salary ? netMonthlySalary(salary) : 0;
  const grossPay = salary ? grossMonthlySalary(salary) : 0;
  const selectedSlip = payslips.find((p) => p.id === selectedSlipId) ?? null;

  return (
    <Card className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-navy text-white">
            <Wallet className="h-5 w-5" />
          </span>
          <div>
            <h2 className="text-base font-bold text-navy">Salary &amp; payslips</h2>
            <p className="text-xs text-graphite/60">
              {isAdmin && !windowOpen
                ? "Visible anytime for HR & Super-admin (employee window: 25th–5th)"
                : "Monthly compensation & downloadable payslip summary"}
            </p>
          </div>
        </div>
        <Chip tone={windowOpen ? "success" : "badge"}>
          {windowOpen ? "Window open (25th–5th)" : "HR / Admin access"}
        </Chip>
      </div>

      {salary ? (
        <div className="rounded-2xl bg-gradient-to-br from-navy to-[#12257a] p-4 text-white">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-[0.12em] text-sky">Monthly take-home</span>
            <span className="text-xs text-white/75">CTC {formatInr(salary.monthly_ctc)}</span>
          </div>
          <p className="mt-1 text-2xl font-bold tabular-nums">{formatInr(netPay)}</p>

          <div className="mt-3 grid grid-cols-2 gap-2 border-t border-white/15 pt-3 text-xs sm:grid-cols-4">
            <div>
              <p className="text-white/65">Basic</p>
              <p className="font-semibold tabular-nums">{formatInr(salary.basic_pay)}</p>
            </div>
            <div>
              <p className="text-white/65">HRA</p>
              <p className="font-semibold tabular-nums">{formatInr(salary.hra)}</p>
            </div>
            <div>
              <p className="text-white/65">Allowances</p>
              <p className="font-semibold tabular-nums">{formatInr(salary.allowances)}</p>
            </div>
            <div>
              <p className="text-white/65">Deductions</p>
              <p className="font-semibold text-coral tabular-nums">-{formatInr(salary.deductions)}</p>
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl bg-arctic px-4 py-4 text-xs text-graphite/65 ring-1 ring-lavender">
          No salary structure has been added yet.
        </div>
      )}

      {isAdmin && (
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="secondary"
            className="min-h-9 px-4 text-xs"
            onClick={() => {
              setShowSalaryForm((v) => !v);
              setShowPayslipForm(false);
            }}
          >
            <Pencil className="h-3.5 w-3.5" />
            {salary ? "Update salary" : "Set salary"}
          </Button>
          <Button
            type="button"
            variant="secondary"
            className="min-h-9 px-4 text-xs"
            onClick={() => {
              setShowPayslipForm((v) => !v);
              setShowSalaryForm(false);
            }}
          >
            <Plus className="h-3.5 w-3.5" />
            Add payslip
          </Button>
        </div>
      )}

      {isAdmin && showSalaryForm && (
        <form action={salaryAction} className="flex flex-col gap-3 rounded-2xl border border-lavender bg-arctic/80 p-4">
          <input type="hidden" name="employeeId" value={employeeId} />
          <p className="text-xs font-bold uppercase tracking-[0.12em] text-navy/70">Monthly salary components (INR)</p>
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1 text-xs font-semibold text-navy">
              Basic pay
              <input
                name="basicPay"
                type="number"
                step="0.01"
                min="0"
                defaultValue={salary?.basic_pay ?? 0}
                className="rounded-xl border border-periwinkle bg-white px-3 py-2 text-sm font-medium text-graphite focus:border-navy focus:outline-none"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs font-semibold text-navy">
              HRA
              <input
                name="hra"
                type="number"
                step="0.01"
                min="0"
                defaultValue={salary?.hra ?? 0}
                className="rounded-xl border border-periwinkle bg-white px-3 py-2 text-sm font-medium text-graphite focus:border-navy focus:outline-none"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs font-semibold text-navy">
              Allowances
              <input
                name="allowances"
                type="number"
                step="0.01"
                min="0"
                defaultValue={salary?.allowances ?? 0}
                className="rounded-xl border border-periwinkle bg-white px-3 py-2 text-sm font-medium text-graphite focus:border-navy focus:outline-none"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs font-semibold text-navy">
              Deductions
              <input
                name="deductions"
                type="number"
                step="0.01"
                min="0"
                defaultValue={salary?.deductions ?? 0}
                className="rounded-xl border border-periwinkle bg-white px-3 py-2 text-sm font-medium text-graphite focus:border-navy focus:outline-none"
              />
            </label>
          </div>
          <label className="flex flex-col gap-1 text-xs font-semibold text-navy">
            Monthly CTC (leave 0 to auto-sum Basic + HRA + Allowances)
            <input
              name="monthlyCtc"
              type="number"
              step="0.01"
              min="0"
              defaultValue={salary?.monthly_ctc ?? 0}
              className="rounded-xl border border-periwinkle bg-white px-3 py-2 text-sm font-medium text-graphite focus:border-navy focus:outline-none"
            />
          </label>
          {salaryState.error && <p className="text-xs font-semibold text-[#a3202a]">{salaryState.error}</p>}
          {salaryState.ok && <p className="text-xs font-semibold text-emerald">{salaryState.message}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" className="min-h-9 px-4 text-xs" onClick={() => setShowSalaryForm(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={salaryPending} className="min-h-9 px-5 text-xs">
              {salaryPending ? "Saving..." : "Save salary"}
            </Button>
          </div>
        </form>
      )}

      {isAdmin && showPayslipForm && (
        <form action={payslipAction} className="flex flex-col gap-3 rounded-2xl border border-lavender bg-arctic/80 p-4">
          <input type="hidden" name="employeeId" value={employeeId} />
          <p className="text-xs font-bold uppercase tracking-[0.12em] text-navy/70">Record monthly payslip</p>
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1 text-xs font-semibold text-navy">
              Pay month
              <input
                name="payMonth"
                type="month"
                required
                defaultValue={defaultMonth}
                className="rounded-xl border border-periwinkle bg-white px-3 py-2 text-sm font-medium text-graphite focus:border-navy focus:outline-none"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs font-semibold text-navy">
              Paid on (optional)
              <input
                name="paidOn"
                type="date"
                className="rounded-xl border border-periwinkle bg-white px-3 py-2 text-sm font-medium text-graphite focus:border-navy focus:outline-none"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs font-semibold text-navy">
              Gross pay
              <input
                name="grossPay"
                type="number"
                step="0.01"
                min="0"
                required
                defaultValue={grossPay}
                className="rounded-xl border border-periwinkle bg-white px-3 py-2 text-sm font-medium text-graphite focus:border-navy focus:outline-none"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs font-semibold text-navy">
              Deductions
              <input
                name="deductions"
                type="number"
                step="0.01"
                min="0"
                required
                defaultValue={salary?.deductions ?? 0}
                className="rounded-xl border border-periwinkle bg-white px-3 py-2 text-sm font-medium text-graphite focus:border-navy focus:outline-none"
              />
            </label>
          </div>
          <label className="flex flex-col gap-1 text-xs font-semibold text-navy">
            Notes (optional)
            <input
              name="notes"
              type="text"
              placeholder="e.g. Monthly payroll settled via bank transfer"
              className="rounded-xl border border-periwinkle bg-white px-3 py-2 text-sm font-medium text-graphite focus:border-navy focus:outline-none"
            />
          </label>
          {payslipState.error && <p className="text-xs font-semibold text-[#a3202a]">{payslipState.error}</p>}
          {payslipState.ok && <p className="text-xs font-semibold text-emerald">{payslipState.message}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" className="min-h-9 px-4 text-xs" onClick={() => setShowPayslipForm(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={payslipPending} className="min-h-9 px-5 text-xs">
              {payslipPending ? "Saving..." : "Save payslip"}
            </Button>
          </div>
        </form>
      )}

      <div className="border-t border-lavender/80 pt-3">
        <div className="mb-2.5 flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-navy/60">Payslips</h3>
          <span className="text-xs font-medium text-graphite/55">
            {payslips.length} {payslips.length === 1 ? "slip" : "slips"}
          </span>
        </div>

        {payslips.length === 0 ? (
          <div className="flex items-center gap-2.5 rounded-xl bg-arctic px-3.5 py-3 text-xs text-graphite/60">
            <FileText className="h-4 w-4 shrink-0 text-navy/40" />
            <span>No payslips published yet.</span>
          </div>
        ) : (
          <ul className="flex flex-col gap-2">
            {payslips.map((slip) => {
              const active = slip.id === selectedSlip?.id;
              return (
                <li
                  key={slip.id}
                  className={`rounded-2xl border p-3 transition ${
                    active ? "border-navy bg-lavender/25" : "border-lavender bg-white hover:border-periwinkle"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-navy">{formatPayMonth(slip.pay_month)}</p>
                      <p className="mt-0.5 flex items-center gap-1.5 text-xs text-graphite/60">
                        <Calendar className="h-3 w-3" />
                        {slip.paid_on ? `Paid ${slip.paid_on}` : "Scheduled payout"}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="text-right">
                        <p className="text-sm font-bold text-navy tabular-nums">{formatInr(slip.net_pay)}</p>
                        <p className="text-[11px] text-graphite/55 tabular-nums">Gross {formatInr(slip.gross_pay)}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedSlipId(active ? null : slip.id)}
                        className="rounded-full bg-lavender px-3 py-1.5 text-xs font-semibold text-navy transition hover:bg-periwinkle"
                      >
                        {active ? "Hide" : "View"}
                      </button>
                    </div>
                  </div>

                  {active && (
                    <div className="mt-3 rounded-xl border border-lavender bg-white p-3.5 text-xs">
                      <div className="flex items-start justify-between gap-2 border-b border-lavender pb-2.5">
                        <div>
                          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-navy/55">Venxr People · Payslip</p>
                          <p className="text-sm font-bold text-navy">{employeeName}</p>
                          {employeeTitle && <p className="text-graphite/65">{employeeTitle}</p>}
                        </div>
                        <button
                          type="button"
                          onClick={() => window.print()}
                          className="inline-flex items-center gap-1 rounded-full bg-navy px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-navy/90"
                        >
                          <Printer className="h-3 w-3" />
                          Print
                        </button>
                      </div>
                      <dl className="mt-2.5 grid grid-cols-3 gap-2">
                        <div>
                          <dt className="text-graphite/55">Gross earnings</dt>
                          <dd className="font-semibold text-navy tabular-nums">{formatInr(slip.gross_pay)}</dd>
                        </div>
                        <div>
                          <dt className="text-graphite/55">Deductions</dt>
                          <dd className="font-semibold text-[#a3202a] tabular-nums">-{formatInr(slip.deductions)}</dd>
                        </div>
                        <div>
                          <dt className="text-graphite/55">Net pay</dt>
                          <dd className="font-bold text-navy tabular-nums">{formatInr(slip.net_pay)}</dd>
                        </div>
                      </dl>
                      {slip.notes && <p className="mt-2 border-t border-lavender/60 pt-2 text-graphite/70">{slip.notes}</p>}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </Card>
  );
}

import Link from "next/link";
import { notFound } from "next/navigation";
import { Check, ChevronLeft, X } from "lucide-react";
import { Avatar, Card, Chip, Field } from "@/components/ui";
import { CATEGORY_LABEL, EXPENSE_STATUS, formatInr, trackerSteps } from "@/lib/expenses";
import { EXPENSE_COLUMNS, type ExpenseRow } from "@/lib/expenses-server";
import { formatDate, formatTime } from "@/lib/format";
import { can } from "@/lib/roles";
import { requireEmployee } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { ExpenseActions } from "./expense-actions";

export default async function ExpensePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await requireEmployee();
  const supabase = await createClient();
  const { data: c } = await supabase.from("expense_claims").select(EXPENSE_COLUMNS).eq("id", id).maybeSingle<ExpenseRow>();
  if (!c) notFound();

  const [{ data: canDecide }, { data: signed }] = await Promise.all([
    supabase.rpc("can_decide_expense", { p_id: id }),
    supabase.storage.from("receipts").createSignedUrl(c.receipt_path, 600),
  ]);
  const mine = c.employee_id === me.id;
  const name = c.employee?.full_name ?? "Someone";
  const firstName = name.split(" ")[0];
  const isPdf = c.receipt_path.endsWith(".pdf");
  const mode = canDecide ? "decide" : c.status === "approved" && can(me.role, "manageEmployees") && !mine ? "pay" : mine && c.status === "submitted" ? "cancel" : null;

  return (
    <div className="flex flex-col gap-4">
      <Link href={mine ? "/expenses" : can(me.role, "manageEmployees") ? "/expenses/all" : "/approvals"} className="flex items-center gap-1 text-sm font-medium text-navy">
        <ChevronLeft className="size-4" strokeWidth={2} /> {mine ? "My claims" : can(me.role, "manageEmployees") ? "All claims" : "Approvals"}
      </Link>

      <Card>
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <Avatar name={name} src={c.employee?.photo_url} />
            <div>
              <h1 className="text-xl font-bold">{formatInr(Number(c.amount))}</h1>
              <p className="text-sm text-graphite/70">
                {CATEGORY_LABEL[c.category]} · {mine ? "Your claim" : name}
              </p>
            </div>
          </div>
          <Chip tone={EXPENSE_STATUS[c.status].tone}>{EXPENSE_STATUS[c.status].label}</Chip>
        </div>

        <ol className="mt-4 flex items-center gap-2" aria-label="Progress">
          {trackerSteps(c.status).map((s, i, all) => (
            <li key={s.label} className="flex flex-1 items-center gap-2">
              <span
                className={`flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                  s.state === "done" ? "bg-emerald text-navy" : s.state === "current" ? "bg-amber text-navy" : s.state === "stopped" ? "bg-coral text-navy" : "bg-lavender text-navy/60"
                }`}
              >
                {s.state === "done" ? <Check className="size-4" strokeWidth={3} /> : s.state === "stopped" ? <X className="size-4" strokeWidth={3} /> : i + 1}
              </span>
              <span className="text-xs font-medium text-graphite">{s.label}</span>
              {i < all.length - 1 && <span className="h-px flex-1 bg-periwinkle" />}
            </li>
          ))}
        </ol>

        <dl className="mt-3">
          <Field label="Spent on" value={formatDate(`${c.expense_date}T00:00:00+05:30`, { weekday: "short", day: "numeric", month: "short", year: "numeric" })} />
          <Field label="For" value={c.description} />
          <Field label="Claimed" value={`${formatDate(c.created_at)}, ${formatTime(c.created_at)}`} />
          {c.decider && <Field label={c.status === "rejected" ? "Rejected by" : "Approved by"} value={c.decider.full_name} />}
          {c.decision_comment && <Field label="Comment" value={c.decision_comment} />}
          {c.paid_at && <Field label="Paid" value={`${formatDate(c.paid_at)} by ${c.payer?.full_name ?? "HR"}`} />}
          {c.payment_reference && <Field label="Reference" value={c.payment_reference} />}
        </dl>
      </Card>

      <Card>
        <h2 className="mb-2 font-bold">Receipt</h2>
        {!signed?.signedUrl ? (
          <p className="text-sm text-graphite/70">The receipt file couldn&apos;t be loaded.</p>
        ) : isPdf ? (
          <a href={signed.signedUrl} target="_blank" rel="noreferrer" className="text-sm font-bold text-navy underline">
            Open the PDF receipt
          </a>
        ) : (
          <a href={signed.signedUrl} target="_blank" rel="noreferrer">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={signed.signedUrl} alt={`Receipt for ${CATEGORY_LABEL[c.category].toLowerCase()}, ${formatInr(Number(c.amount))}`} className="max-h-96 w-full rounded-2xl object-contain ring-1 ring-lavender" />
          </a>
        )}
      </Card>

      {mode && (
        <Card>
          <ExpenseActions id={c.id} mode={mode} firstName={firstName} />
        </Card>
      )}
    </div>
  );
}

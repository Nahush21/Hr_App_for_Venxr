import Link from "next/link";
import { CheckCircle2, ChevronRight, MessageCircleQuestion } from "lucide-react";
import { Avatar, Card, Chip, EmptyState, PageHeader } from "@/components/ui";
import { CATEGORY_LABEL, formatInr, type ExpenseCategory } from "@/lib/expenses";
import { requireFeature } from "@/lib/guards";
import { formatDays } from "@/lib/leave";
import { describeDates, KIND_LABEL, type Half, type RequestKind } from "@/lib/requests";
import { can } from "@/lib/roles";
import { createClient } from "@/lib/supabase/server";

type InboxRow = {
  id: string;
  kind: RequestKind;
  requester_name: string;
  requester_photo: string | null;
  leave_type: string | null;
  start_date: string;
  end_date: string;
  half: Half;
  days: number;
  reason: string;
  awaiting_reply: boolean;
  message_count: number;
};

type ClaimRow = {
  id: string;
  employee_name: string;
  photo_url: string | null;
  category: ExpenseCategory;
  amount: number;
  expense_date: string;
  description: string;
};

export default async function ApprovalsPage({ searchParams }: { searchParams: Promise<{ scope?: string }> }) {
  const { me } = await requireFeature("leave", "wfh", "regularisation", "expenses");
  const isHr = can(me.role, "manageEmployees");
  const scope = isHr && (await searchParams).scope === "all" ? "all" : "mine";
  const supabase = await createClient();
  const [{ data }, { data: claimData }] = await Promise.all([
    supabase.rpc("approval_inbox", { p_scope: scope }),
    supabase.rpc("expense_inbox"),
  ]);
  const rows = (data ?? []) as InboxRow[];
  const claims = (claimData ?? []) as ClaimRow[];

  return (
    <div className="flex flex-col gap-5 animate-fade-up">
      <PageHeader
        eyebrow="Decisions"
        title="Approvals"
        subtitle={scope === "all" ? "Every pending request across Venxr" : "Requests waiting for your decision"}
      />

      {isHr && (
        <div className="grid max-w-xs grid-cols-2 gap-1 rounded-full bg-white p-1.5 shadow-venxr ring-1 ring-lavender/90">
          {(["mine", "all"] as const).map((s) => (
            <Link
              key={s}
              href={s === "mine" ? "/approvals" : "/approvals?scope=all"}
              aria-current={scope === s ? "page" : undefined}
              className={`rounded-full py-2 text-center text-xs font-bold tracking-tight transition-all sm:text-sm ${
                scope === s ? "bg-navy text-white shadow-sm" : "text-navy/70 hover:bg-arctic hover:text-navy"
              }`}
            >
              {s === "mine" ? "For me" : "All (HR)"}
            </Link>
          ))}
        </div>
      )}

      <Card>
        {rows.length === 0 ? (
          <EmptyState icon={CheckCircle2} title="All caught up" subtitle="No pending leave, WFH, or attendance requests." />
        ) : (
          <ul className="divide-y divide-lavender/75">
            {rows.map((r) => (
              <li key={r.id}>
                <Link
                  href={`/requests/${r.id}`}
                  className="group -mx-2 flex items-center gap-3.5 rounded-2xl px-2 py-3.5 transition-colors hover:bg-arctic"
                >
                  <Avatar name={r.requester_name} src={r.requester_photo} size={42} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-bold text-navy">{r.requester_name}</span>
                    <span className="mt-0.5 block text-xs font-medium text-graphite/70">
                      {r.kind === "leave" && r.leave_type ? `${r.leave_type} leave` : KIND_LABEL[r.kind]} ·{" "}
                      {describeDates(r.start_date, r.end_date, r.half)}
                      {r.kind !== "regularisation" && ` · ${formatDays(Number(r.days))}`}
                    </span>
                    <span className="mt-0.5 block truncate text-xs text-graphite/55">“{r.reason}”</span>
                  </span>
                  {r.awaiting_reply ? (
                    <Chip tone="warning" dot>
                      Awaiting reply
                    </Chip>
                  ) : r.message_count > 0 ? (
                    <MessageCircleQuestion className="size-4 shrink-0 text-navy/65" strokeWidth={2} aria-label="Has replies" />
                  ) : null}
                  <ChevronRight className="size-4 shrink-0 text-navy/40 transition-transform group-hover:translate-x-0.5 group-hover:text-navy" strokeWidth={2} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {claims.length > 0 && (
        <Card>
          <h2 className="mb-2 text-base font-bold">Expense claims</h2>
          <ul className="divide-y divide-lavender/75">
            {claims.map((c) => (
              <li key={c.id}>
                <Link
                  href={`/expenses/${c.id}`}
                  className="group -mx-2 flex items-center gap-3.5 rounded-2xl px-2 py-3.5 transition-colors hover:bg-arctic"
                >
                  <Avatar name={c.employee_name} src={c.photo_url} size={42} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-bold text-navy">{c.employee_name}</span>
                    <span className="mt-0.5 block truncate text-xs text-graphite/65">
                      {CATEGORY_LABEL[c.category]} · {c.description}
                    </span>
                  </span>
                  <span className="font-heading text-sm font-bold tabular-nums text-navy">{formatInr(Number(c.amount))}</span>
                  <ChevronRight className="size-4 shrink-0 text-navy/40 transition-transform group-hover:translate-x-0.5 group-hover:text-navy" strokeWidth={2} />
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}

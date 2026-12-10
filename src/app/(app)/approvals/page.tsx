import Link from "next/link";
import { ChevronRight, MessageCircleQuestion } from "lucide-react";
import { Avatar, Card, Chip, PageHeader } from "@/components/ui";
import { formatInr, CATEGORY_LABEL, type ExpenseCategory } from "@/lib/expenses";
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

export default async function ApprovalsPage({ searchParams }: { searchParams: Promise<{ scope?: string }> }) {
  const { me } = await requireFeature("leave", "wfh");
  const isHr = can(me.role, "manageEmployees");
  const scope = isHr && (await searchParams).scope === "all" ? "all" : "mine";
  const supabase = await createClient();
  const { data } = await supabase.rpc("approval_inbox", { p_scope: scope });
  const rows = (data ?? []) as InboxRow[];
  const { data: claimData } = await supabase.rpc("expense_inbox");
  const claims = (claimData ?? []) as { id: string; employee_name: string; photo_url: string | null; category: ExpenseCategory; amount: number; expense_date: string; description: string }[];

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Approvals" subtitle={scope === "all" ? "Every pending request you can decide" : "Requests waiting for you"} />
      {isHr && (
        <div className="grid grid-cols-2 gap-2 rounded-full bg-white p-1 ring-1 ring-lavender">
          {(["mine", "all"] as const).map((s) => (
            <Link
              key={s}
              href={s === "mine" ? "/approvals" : "/approvals?scope=all"}
              aria-current={scope === s ? "page" : undefined}
              className={`rounded-full py-2 text-center text-sm font-bold ${scope === s ? "bg-navy text-white" : "text-navy"}`}
            >
              {s === "mine" ? "For me" : "All (HR)"}
            </Link>
          ))}
        </div>
      )}
      <Card>
        {rows.length === 0 ? (
          <p className="py-6 text-center text-sm text-graphite/70">Nothing waiting. 🎉</p>
        ) : (
          <ul className="divide-y divide-lavender">
            {rows.map((r) => (
              <li key={r.id}>
                <Link href={`/requests/${r.id}`} className="flex items-center gap-3 py-3">
                  <Avatar name={r.requester_name} src={r.requester_photo} size={40} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-graphite">{r.requester_name}</span>
                    <span className="block text-xs text-graphite/70">
                      {r.kind === "leave" && r.leave_type ? `${r.leave_type} leave` : KIND_LABEL[r.kind]} · {describeDates(r.start_date, r.end_date, r.half)}
                      {r.kind !== "regularisation" && ` · ${formatDays(Number(r.days))}`}
                    </span>
                    <span className="block truncate text-xs text-graphite/60">“{r.reason}”</span>
                  </span>
                  {r.awaiting_reply ? (
                    <Chip tone="warning">Awaiting reply</Chip>
                  ) : r.message_count > 0 ? (
                    <MessageCircleQuestion className="size-5 text-navy" strokeWidth={2} aria-label="Has replies" />
                  ) : null}
                  <ChevronRight className="size-4 text-navy" strokeWidth={2} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
      {claims.length > 0 && (
        <Card>
          <h2 className="mb-1 font-bold">Expense claims</h2>
          <ul className="divide-y divide-lavender">
            {claims.map((c) => (
              <li key={c.id}>
                <Link href={`/expenses/${c.id}`} className="flex items-center gap-3 py-3">
                  <Avatar name={c.employee_name} src={c.photo_url} size={40} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-graphite">{c.employee_name}</span>
                    <span className="block truncate text-xs text-graphite/70">
                      {CATEGORY_LABEL[c.category]} · {c.description}
                    </span>
                  </span>
                  <span className="text-sm font-bold tabular-nums text-navy">{formatInr(Number(c.amount))}</span>
                  <ChevronRight className="size-4 text-navy" strokeWidth={2} />
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}

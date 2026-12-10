import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { CATEGORY_LABEL, EXPENSE_STATUS, formatInr } from "@/lib/expenses";
import type { ExpenseRow } from "@/lib/expenses-server";
import { formatDate } from "@/lib/format";
import { Avatar, Chip } from "./ui";

export function ExpenseList({ claims, showEmployee = false }: { claims: ExpenseRow[]; showEmployee?: boolean }) {
  return (
    <ul className="divide-y divide-lavender">
      {claims.map((c) => (
        <li key={c.id}>
          <Link href={`/expenses/${c.id}`} className="flex items-center gap-3 py-3">
            {showEmployee && c.employee && <Avatar name={c.employee.full_name} src={c.employee.photo_url} size={36} />}
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium text-graphite">
                {showEmployee && c.employee ? `${c.employee.full_name} · ` : ""}
                {CATEGORY_LABEL[c.category]}
              </span>
              <span className="block truncate text-xs text-graphite/70">
                {formatDate(`${c.expense_date}T00:00:00+05:30`, { day: "numeric", month: "short" })} · {c.description}
              </span>
            </span>
            <span className="text-sm font-bold tabular-nums text-navy">{formatInr(Number(c.amount))}</span>
            <Chip tone={EXPENSE_STATUS[c.status].tone}>{EXPENSE_STATUS[c.status].label}</Chip>
            <ChevronRight className="size-4 text-navy" strokeWidth={2} />
          </Link>
        </li>
      ))}
    </ul>
  );
}

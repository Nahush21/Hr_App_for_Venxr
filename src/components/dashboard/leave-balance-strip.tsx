import Link from "next/link";
import { formatDays } from "@/lib/leave";
import type { BalanceSummary } from "@/lib/dashboard-server";

/** Clean single-row leave balance card ("Leave balance | 11.5 Casual | 6 Sick") tapping through to /leave. */
export function LeaveBalanceStrip({ balances }: { balances: BalanceSummary[] }) {
  return (
    <Link
      href="/leave"
      className="flex items-center justify-between gap-4 rounded-[1.5rem] bg-white px-5 py-4 shadow-venxr ring-1 ring-lavender/90 transition-all hover:-translate-y-0.5 hover:ring-periwinkle"
    >
      <span className="font-heading text-base font-bold text-navy">Leave balance</span>
      {balances.length === 0 ? (
        <span className="text-right text-sm text-graphite/60">Not set up yet</span>
      ) : (
        <span className="flex items-center divide-x divide-lavender">
          {balances.slice(0, 3).map((b) => (
            <span
              key={b.typeId}
              title={`${formatDays(b.available)} of ${b.name} left`}
              className="flex min-w-14 flex-col items-center px-3 first:pl-0 last:pr-0"
            >
              <span className="font-heading text-xl font-bold leading-none text-navy tabular-nums">{trim(b.available)}</span>
              <span className="mt-1 text-[11px] font-medium capitalize text-graphite/65">{b.name}</span>
            </span>
          ))}
        </span>
      )}
    </Link>
  );
}

const trim = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

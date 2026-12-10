import Link from "next/link";
import type { FeatureFlags } from "@/lib/features";
import { isVisible } from "@/lib/features";
import type { Role } from "@/lib/roles";

/** Leave · WFH · Expenses switcher shown at the top of each Requests page. */
export function RequestsTabs({ current, flags, role }: { current: "leave" | "wfh" | "expenses"; flags: FeatureFlags; role: Role }) {
  const tabs = [
    isVisible(flags, "leave", role) && { key: "leave", href: "/leave", label: "Leave" },
    isVisible(flags, "wfh", role) && { key: "wfh", href: "/wfh", label: "WFH" },
    isVisible(flags, "expenses", role) && { key: "expenses", href: "/expenses", label: "Expenses" },
  ].filter(Boolean) as { key: string; href: string; label: string }[];

  return (
    <nav aria-label="Requests" className="mb-4 grid gap-1 rounded-full bg-white p-1 ring-1 ring-lavender" style={{ gridTemplateColumns: `repeat(${tabs.length}, 1fr)` }}>
      {tabs.map((t) => (
        <Link
          key={t.key}
          href={t.href}
          aria-current={current === t.key ? "page" : undefined}
          className={`rounded-full py-2 text-center text-sm font-bold ${current === t.key ? "bg-navy text-white" : "text-navy"}`}
        >
          {t.label}
        </Link>
      ))}
    </nav>
  );
}

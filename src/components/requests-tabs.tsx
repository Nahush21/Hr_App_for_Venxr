import Link from "next/link";
import type { FeatureFlags } from "@/lib/features";
import { isVisible } from "@/lib/features";
import type { Role } from "@/lib/roles";

/** Floating white segmented pill switcher (`Leave · WFH · Expenses`) overlapping the Deep Navy header on mobile. */
export function RequestsTabs({ current, flags, role }: { current: "leave" | "wfh" | "expenses"; flags: FeatureFlags; role: Role }) {
  const tabs = [
    isVisible(flags, "leave", role) && { key: "leave", href: "/leave", label: "Leave" },
    isVisible(flags, "wfh", role) && { key: "wfh", href: "/wfh", label: "WFH" },
    isVisible(flags, "expenses", role) && { key: "expenses", href: "/expenses", label: "Expenses" },
  ].filter(Boolean) as { key: string; href: string; label: string }[];

  return (
    <nav
      aria-label="Requests"
      className="relative z-[1] -mt-9 grid w-full max-w-md gap-1 self-center rounded-full bg-white p-1.5 shadow-[0_10px_28px_-10px_rgba(5,5,69,0.2)] ring-1 ring-lavender/80 lg:mt-0 lg:self-start"
      style={{ gridTemplateColumns: `repeat(${Math.max(tabs.length, 1)}, 1fr)` }}
    >
      {tabs.map((t) => {
        const active = current === t.key;
        return (
          <Link
            key={t.key}
            href={t.href}
            aria-current={active ? "page" : undefined}
            className={`rounded-full py-2.5 text-center text-sm font-bold tracking-tight transition-all ${
              active ? "bg-navy text-white shadow-sm" : "text-navy hover:bg-arctic"
            }`}
          >
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}

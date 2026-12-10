"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarRange, Clock, Home } from "lucide-react";

const ITEMS = [
  { href: "/", label: "Home", icon: Home, match: (p: string) => p === "/" },
  { href: "/attendance", label: "Attendance", icon: Clock, match: (p: string) => p.startsWith("/attendance") },
  {
    href: "/requests",
    label: "Requests",
    icon: CalendarRange,
    match: (p: string) => ["/requests", "/leave", "/wfh", "/expenses"].some((r) => p === r || p.startsWith(`${r}/`)),
  },
];

/** Deep Navy mobile bottom bar with Sky Blue active pill; hidden on desktop (`lg+`). */
export function BottomNav({ hidden = [] }: { hidden?: string[] }) {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed inset-x-0 bottom-0 z-20 rounded-t-[1.75rem] bg-navy px-4 pb-[calc(env(safe-area-inset-bottom)+0.65rem)] pt-2.5 shadow-[0_-8px_30px_rgba(5,5,69,0.18)] lg:hidden"
    >
      <ul className="mx-auto grid max-w-md grid-cols-3 items-center gap-2">
        {ITEMS.filter((item) => !hidden.includes(item.href)).map(({ href, label, icon: Icon, match }) => {
          const active = match(pathname);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex flex-col items-center justify-center gap-0.5 rounded-full py-2 text-xs transition-all duration-150 ${
                  active
                    ? "bg-sky font-heading font-bold text-navy shadow-sm"
                    : "font-medium text-white/85 hover:bg-white/10 hover:text-white"
                }`}
              >
                <Icon className="size-5 shrink-0" strokeWidth={active ? 2.1 : 1.85} />
                <span>{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

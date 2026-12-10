"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, Clock, Home, Laptop, User, Users } from "lucide-react";

const ITEMS = [
  { href: "/", label: "Home", icon: Home },
  { href: "/attendance", label: "Attendance", icon: Clock },
  { href: "/leave", label: "Leave", icon: CalendarDays },
  { href: "/wfh", label: "WFH", icon: Laptop },
  { href: "/people", label: "People", icon: Users },
  { href: "/me", label: "Me", icon: User },
];

/** `hidden` lists hrefs whose feature is switched off for this user. */
export function BottomNav({ hidden = [] }: { hidden?: string[] }) {
  const pathname = usePathname();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-lavender bg-white pb-[env(safe-area-inset-bottom)]">
      <ul className="mx-auto flex max-w-lg">
        {ITEMS.filter((item) => !hidden.includes(item.href)).map(({ href, label, icon: Icon }) => {
          const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
          return (
            <li key={href} className="flex-1">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex flex-col items-center gap-1 py-2 text-[11px] ${active ? "font-bold text-navy" : "text-graphite/60"}`}
              >
                <span className={`flex h-8 w-14 items-center justify-center rounded-full ${active ? "bg-lavender" : ""}`}>
                  <Icon className="size-5" strokeWidth={2} />
                </span>
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

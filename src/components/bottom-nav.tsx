"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ClipboardList, Clock, Home } from "lucide-react";

const ITEMS = [
  { href: "/", label: "Home", icon: Home, match: (p: string) => p === "/" },
  { href: "/attendance", label: "Attendance", icon: Clock, match: (p: string) => p.startsWith("/attendance") },
  {
    href: "/requests",
    label: "Requests",
    icon: ClipboardList,
    match: (p: string) => ["/requests", "/leave", "/wfh", "/expenses"].some((r) => p === r || p.startsWith(`${r}/`)),
  },
];

/** `hidden` lists hrefs whose feature is switched off for this user. */
export function BottomNav({ hidden = [] }: { hidden?: string[] }) {
  const pathname = usePathname();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-lavender bg-white pb-[env(safe-area-inset-bottom)]">
      <ul className="mx-auto flex max-w-lg">
        {ITEMS.filter((item) => !hidden.includes(item.href)).map(({ href, label, icon: Icon, match }) => {
          const active = match(pathname);
          return (
            <li key={href} className="flex-1">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex flex-col items-center gap-1 py-2 text-xs ${active ? "font-bold text-navy" : "text-graphite/60"}`}
              >
                <span className={`flex h-8 w-16 items-center justify-center rounded-full ${active ? "bg-lavender" : ""}`}>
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
